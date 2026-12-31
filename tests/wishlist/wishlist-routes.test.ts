import { beforeEach, describe, expect, mock, test } from "bun:test";
import type {
  AddWishlistItemRecordResult,
  WishlistItemWithProduct,
} from "@/lib/wishlist/repository";

process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-secret-key";
process.env.SUPABASE_STORAGE_BUCKET = "product-images";

type GuardMode = "customer" | "unauthenticated";

let guardMode: GuardMode = "customer";
let repositoryItems: WishlistItemWithProduct[] = [];
let repositoryTotal = 0;
let addResult: AddWishlistItemRecordResult;
let removeResult = false;

const calls: Array<{ name: string; args: unknown }> = [];
const createdAt = new Date("2026-12-31T09:00:00.000Z");

function makeWishlistItem(): WishlistItemWithProduct {
  return {
    id: "wishlist-item-1",
    wishlistId: "wishlist-1",
    productId: "product-1",
    createdAt,
    product: {
      id: "product-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
      basePrice: 249000,
      status: "active",
      category: {
        id: "category-1",
        name: "Tops",
        slug: "tops",
      },
      images: [],
    },
  };
}

mock.module("server-only", () => ({}));

mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async () => {
        if (guardMode === "unauthenticated") {
          return null;
        }

        return {
          user: {
            id: "user-1",
            name: "Customer",
            email: "customer@example.com",
            role: "customer",
          },
        };
      },
    },
  },
}));

mock.module("@/lib/wishlist/repository", () => ({
  wishlistRepository: {
    findPageByUser: async (params: unknown) => {
      calls.push({ name: "findPageByUser", args: params });
      return { items: repositoryItems, total: repositoryTotal };
    },
    findItemIdByProduct: async (params: unknown) => {
      calls.push({ name: "findItemIdByProduct", args: params });
      return "wishlist-item-1";
    },
    addItem: async (params: unknown) => {
      calls.push({ name: "addItem", args: params });
      return addResult;
    },
    removeItem: async (params: unknown) => {
      calls.push({ name: "removeItem", args: params });
      return removeResult;
    },
  },
}));

const wishlistItemsRoute = await import("@/app/api/v1/wishlist/items/route");
const wishlistItemRoute = await import(
  "@/app/api/v1/wishlist/items/[id]/route"
);

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/v1/wishlist/items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function readError(response: Response) {
  return (await response.json()) as {
    success: false;
    error: {
      code: string;
      details?: Array<{ field: string }>;
    };
  };
}

beforeEach(() => {
  guardMode = "customer";
  repositoryItems = [makeWishlistItem()];
  repositoryTotal = 1;
  addResult = {
    status: "added",
    item: makeWishlistItem(),
    created: true,
  };
  removeResult = true;
  calls.length = 0;
});

describe("GET /api/v1/wishlist/items", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";

    const response = await wishlistItemsRoute.GET(
      new Request("http://localhost/api/v1/wishlist/items"),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(calls).toHaveLength(0);
  });

  test("returns only the current user's wishlist with pagination", async () => {
    const response = await wishlistItemsRoute.GET(
      new Request("http://localhost/api/v1/wishlist/items?page=2&limit=10"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: [
        {
          id: "wishlist-item-1",
          productId: "product-1",
          product: {
            id: "product-1",
            name: "Linen Shirt",
            slug: "linen-shirt",
            basePrice: 249000,
          },
        },
      ],
      meta: {
        pagination: {
          page: 2,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      },
    });
    expect(calls).toEqual([
      {
        name: "findPageByUser",
        args: { userId: "user-1", skip: 10, take: 10 },
      },
    ]);
  });

  test("validates pagination parameters", async () => {
    const response = await wishlistItemsRoute.GET(
      new Request("http://localhost/api/v1/wishlist/items?limit=101"),
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(calls).toHaveLength(0);
  });
});

describe("POST /api/v1/wishlist/items", () => {
  test("requires authentication before validation", async () => {
    guardMode = "unauthenticated";

    const response = await wishlistItemsRoute.POST(jsonRequest({}));

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
    expect(calls).toHaveLength(0);
  });

  test("validates the product id", async () => {
    const response = await wishlistItemsRoute.POST(
      jsonRequest({ productId: "  " }),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.productId");
    expect(calls).toHaveLength(0);
  });

  test("adds a product for the authenticated user and strips unknown fields", async () => {
    const response = await wishlistItemsRoute.POST(
      jsonRequest({ productId: "product-1", userId: "attacker-user" }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        id: "wishlist-item-1",
        productId: "product-1",
        product: { name: "Linen Shirt" },
      },
    });
    expect(calls).toEqual([
      { name: "addItem", args: { userId: "user-1", productId: "product-1" } },
    ]);
  });

  test("returns 200 with the existing entry when the product is already saved", async () => {
    addResult = {
      status: "added",
      item: makeWishlistItem(),
      created: false,
    };

    const response = await wishlistItemsRoute.POST(
      jsonRequest({ productId: "product-1" }),
    );

    expect(response.status).toBe(200);
    expect((await response.json()).data.id).toBe("wishlist-item-1");
  });

  test("returns not found when the product is unavailable", async () => {
    addResult = { status: "product_unavailable" };

    const response = await wishlistItemsRoute.POST(
      jsonRequest({ productId: "product-1" }),
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });
});

describe("DELETE /api/v1/wishlist/items/:id", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";

    const response = await wishlistItemRoute.DELETE(
      new Request("http://localhost/api/v1/wishlist/items/wishlist-item-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "wishlist-item-1" }) },
    );

    expect(response.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  test("hides missing or non-owned wishlist items", async () => {
    removeResult = false;

    const response = await wishlistItemRoute.DELETE(
      new Request("http://localhost/api/v1/wishlist/items/other-item", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "other-item" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
    expect(calls).toEqual([
      {
        name: "removeItem",
        args: { userId: "user-1", itemId: "other-item" },
      },
    ]);
  });

  test("removes an owned wishlist item and returns 204", async () => {
    const response = await wishlistItemRoute.DELETE(
      new Request("http://localhost/api/v1/wishlist/items/wishlist-item-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "wishlist-item-1" }) },
    );

    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("");
    expect(calls).toEqual([
      {
        name: "removeItem",
        args: { userId: "user-1", itemId: "wishlist-item-1" },
      },
    ]);
  });
});
