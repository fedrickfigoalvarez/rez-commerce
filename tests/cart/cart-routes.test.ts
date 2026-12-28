import { beforeEach, describe, expect, mock, test } from "bun:test";

type GuardMode = "customer" | "unauthenticated";

let guardMode: GuardMode = "customer";
let repositoryResult: unknown;
const repositoryCalls: Array<{ name: string; args: unknown[] }> = [];
let repositoryItems: unknown[] = [];

const createdAt = new Date("2026-12-21T10:00:00.000Z");
const updatedAt = new Date("2026-12-21T11:00:00.000Z");

const cartItem = {
  id: "cart-item-1",
  cartId: "cart-1",
  variantId: "variant-1",
  quantity: 2,
  createdAt,
  updatedAt,
  variant: {
    id: "variant-1",
    productId: "product-1",
    sku: "LINEN-M-SAND",
    size: "M",
    colorName: "Sand",
    colorCode: "#D8C3A5",
    priceAdjustment: 10000,
    stockQuantity: 12,
    isActive: true,
    createdAt,
    updatedAt,
    product: {
      id: "product-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
      basePrice: 249000,
      status: "active",
      images: [],
    },
  },
};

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

mock.module("@/lib/cart/repository", () => ({
  cartRepository: {
    findItems: async (userId: string) => {
      repositoryCalls.push({ name: "findItems", args: [userId] });
      return repositoryItems;
    },
    addItem: async (params: unknown) => {
      repositoryCalls.push({ name: "addItem", args: [params] });
      return repositoryResult;
    },
    updateItem: async (params: unknown) => {
      repositoryCalls.push({ name: "updateItem", args: [params] });
      return repositoryResult;
    },
    removeItem: async (params: unknown) => {
      repositoryCalls.push({ name: "removeItem", args: [params] });
      return repositoryResult;
    },
  },
}));

const cartItemsRoute = await import("@/app/api/v1/cart/items/route");
const cartItemRoute = await import("@/app/api/v1/cart/items/[id]/route");
const cartRoute = await import("@/app/api/v1/cart/route");

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/v1/cart/items", {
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
  repositoryCalls.length = 0;
  repositoryItems = [];
  repositoryResult = {
    status: "added",
    item: cartItem,
    created: true,
  };
});

describe("GET /api/v1/cart", () => {
  test("requires an authenticated user", async () => {
    guardMode = "unauthenticated";

    const response = await cartRoute.GET(new Request("http://localhost/api/v1/cart"));

    expect(response.status).toBe(401);
    expect(repositoryCalls).toHaveLength(0);
  });

  test("returns only the current user's cart and trusted subtotal", async () => {
    repositoryItems = [cartItem, { ...cartItem, id: "cart-item-2", quantity: 1 }];

    const response = await cartRoute.GET(new Request("http://localhost/api/v1/cart"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        totalItems: 3,
        subtotal: 777000,
        items: [
          { id: "cart-item-1", quantity: 2, unitPrice: 259000, lineTotal: 518000 },
          { id: "cart-item-2", quantity: 1, unitPrice: 259000, lineTotal: 259000 },
        ],
      },
    });
    expect(repositoryCalls).toEqual([{ name: "findItems", args: ["user-1"] }]);
  });

  test("returns an empty cart with zero totals for a new customer", async () => {
    const response = await cartRoute.GET(
      new Request("http://localhost/api/v1/cart"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      data: { items: [], totalItems: 0, subtotal: 0 },
    });
  });
});

describe("PATCH /api/v1/cart/items/:id", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";
    const response = await cartItemRoute.PATCH(
      jsonRequest({ quantity: 1 }),
      { params: Promise.resolve({ id: "cart-item-1" }) },
    );

    expect(response.status).toBe(401);
    expect(repositoryCalls).toHaveLength(0);
  });

  test("validates quantity and passes authenticated owner to the service", async () => {
    const invalid = await cartItemRoute.PATCH(
      jsonRequest({ quantity: 0 }),
      { params: Promise.resolve({ id: "cart-item-1" }) },
    );
    expect(invalid.status).toBe(400);

    repositoryResult = { status: "updated", item: { ...cartItem, quantity: 4 } };
    const response = await cartItemRoute.PATCH(
      jsonRequest({ quantity: 4, unitPrice: 1 }),
      { params: Promise.resolve({ id: "cart-item-1" }) },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      data: { quantity: 4, unitPrice: 259000, lineTotal: 1036000 },
    });
    expect(repositoryCalls).toContainEqual({
      name: "updateItem",
      args: [{ userId: "user-1", itemId: "cart-item-1", quantity: 4 }],
    });
  });

  test("hides items not owned by the current user", async () => {
    repositoryResult = { status: "not_found" };
    const response = await cartItemRoute.PATCH(
      jsonRequest({ quantity: 1 }),
      { params: Promise.resolve({ id: "other-customer-item" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });

  test("rejects quantity above current stock", async () => {
    repositoryResult = { status: "insufficient_stock", available: 1 };
    const response = await cartItemRoute.PATCH(
      jsonRequest({ quantity: 2 }),
      { params: Promise.resolve({ id: "cart-item-1" }) },
    );

    expect(response.status).toBe(409);
  });
});

describe("DELETE /api/v1/cart/items/:id", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";
    const response = await cartItemRoute.DELETE(
      new Request("http://localhost/api/v1/cart/items/cart-item-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "cart-item-1" }) },
    );

    expect(response.status).toBe(401);
    expect(repositoryCalls).toHaveLength(0);
  });

  test("removes an owned item without returning a body", async () => {
    repositoryResult = true;
    const response = await cartItemRoute.DELETE(
      new Request("http://localhost/api/v1/cart/items/cart-item-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "cart-item-1" }) },
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(repositoryCalls).toContainEqual({
      name: "removeItem",
      args: [{ userId: "user-1", itemId: "cart-item-1" }],
    });
  });

  test("returns not found for an item outside the user's cart", async () => {
    repositoryResult = false;
    const response = await cartItemRoute.DELETE(
      new Request("http://localhost/api/v1/cart/items/other", { method: "DELETE" }),
      { params: Promise.resolve({ id: "other" }) },
    );

    expect(response.status).toBe(404);
  });
});

describe("POST /api/v1/cart/items", () => {
  test("requires an authenticated user before validation", async () => {
    guardMode = "unauthenticated";
    const response = await cartItemsRoute.POST(jsonRequest({}));

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects invalid item input", async () => {
    const response = await cartItemsRoute.POST(
      jsonRequest({ variantId: "variant-1", quantity: 0 }),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.quantity");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("creates a new cart item and returns the server-derived prices", async () => {
    const response = await cartItemsRoute.POST(
      jsonRequest({ variantId: "variant-1", quantity: 2 }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      data: {
        id: "cart-item-1",
        cartId: "cart-1",
        variantId: "variant-1",
        quantity: 2,
        unitPrice: 259000,
        lineTotal: 518000,
        variant: {
          id: "variant-1",
          productId: "product-1",
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
          colorCode: "#D8C3A5",
          finalPrice: 259000,
          stockQuantity: 12,
          isActive: true,
        },
        product: {
          id: "product-1",
          name: "Linen Shirt",
          slug: "linen-shirt",
          primaryImage: null,
        },
      },
    });
    expect(repositoryCalls).toEqual([
      {
        name: "addItem",
        args: [{ userId: "user-1", variantId: "variant-1", quantity: 2 }],
      },
    ]);
  });

  test("returns 200 when an existing variant row is merged", async () => {
    repositoryResult = {
      status: "added",
      item: { ...cartItem, quantity: 5 },
      created: false,
    };

    const response = await cartItemsRoute.POST(
      jsonRequest({ variantId: "variant-1", quantity: 3 }),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      data: { quantity: number; lineTotal: number };
    };
    expect(body.data.quantity).toBe(5);
    expect(body.data.lineTotal).toBe(1295000);
  });

  test("returns 409 when the total quantity exceeds stock", async () => {
    repositoryResult = {
      status: "insufficient_stock",
      available: 2,
      currentQuantity: 2,
    };

    const response = await cartItemsRoute.POST(
      jsonRequest({ variantId: "variant-1", quantity: 1 }),
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error.code).toBe("CONFLICT");
  });

  test("ignores client-supplied prices, totals, and user identity", async () => {
    repositoryResult = {
      status: "added",
      item: { ...cartItem, quantity: 1 },
      created: true,
    };

    const response = await cartItemsRoute.POST(
      jsonRequest({
        variantId: "variant-1",
        quantity: 1,
        unitPrice: 1,
        lineTotal: 1,
        userId: "other-user",
      }),
    );

    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      data: { quantity: number; lineTotal: number };
    };
    expect(body.data.lineTotal).toBe(259000);
    expect(repositoryCalls).toEqual([
      {
        name: "addItem",
        args: [{ userId: "user-1", variantId: "variant-1", quantity: 1 }],
      },
    ]);
  });

  test("returns 404 when the variant is unavailable", async () => {
    repositoryResult = { status: "variant_unavailable" };

    const response = await cartItemsRoute.POST(
      jsonRequest({ variantId: "variant-1", quantity: 1 }),
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });
});
