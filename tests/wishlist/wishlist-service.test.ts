import { describe, expect, mock, test } from "bun:test";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  AddWishlistItemRecordResult,
  WishlistItemWithProduct,
  WishlistRepository,
} from "@/lib/wishlist/repository";

process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-secret-key";
process.env.SUPABASE_STORAGE_BUCKET = "product-images";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const {
  addWishlistItem,
  getWishlistItemIdForProduct,
  listWishlistItems,
  removeWishlistItem,
} = await import("@/lib/wishlist/service");

const createdAt = new Date("2026-12-31T09:00:00.000Z");
const updatedAt = new Date("2026-12-31T09:05:00.000Z");

function makeWishlistItem(
  overrides: Partial<WishlistItemWithProduct> = {},
): WishlistItemWithProduct {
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
    ...overrides,
  };
}

function createRepository(
  overrides: Partial<WishlistRepository> = {},
): WishlistRepository {
  return {
    findPageByUser: async () => ({ items: [], total: 0 }),
    findItemIdByProduct: async () => null,
    addItem: async () => ({ status: "product_unavailable" }),
    removeItem: async () => false,
    ...overrides,
  };
}

async function expectApiError(
  promise: Promise<unknown>,
  expected: { code: ApiErrorCode; status: ApiErrorStatus; message: string },
): Promise<void> {
  let caught: unknown;

  try {
    await promise;
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(ApiError);
  const apiError = caught as ApiError;
  expect(apiError.code).toBe(expected.code);
  expect(apiError.status).toBe(expected.status);
  expect(apiError.message).toBe(expected.message);
}

describe("listWishlistItems", () => {
  test("scopes the query to the owner and returns pagination metadata", async () => {
    const findPageByUser = mock(async () => ({
      items: [makeWishlistItem()],
      total: 21,
    }));
    const repository = createRepository({ findPageByUser });

    const result = await listWishlistItems(
      "user-1",
      { page: 2, limit: 20 },
      repository,
    );

    expect(findPageByUser).toHaveBeenCalledWith({
      userId: "user-1",
      skip: 20,
      take: 20,
    });
    expect(result.pagination).toEqual({
      page: 2,
      limit: 20,
      total: 21,
      totalPages: 2,
    });
    expect(result.items[0]).toEqual({
      id: "wishlist-item-1",
      productId: "product-1",
      createdAt: "2026-12-31T09:00:00.000Z",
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
        primaryImage: null,
      },
    });
  });

  test("includes the primary product image summary", async () => {
    const item = makeWishlistItem();
    item.product.images = [
      {
        id: "image-1",
        productId: "product-1",
        objectKey: "products/linen-shirt.webp",
        altText: "Linen shirt front",
        mimeType: "image/webp",
        sizeBytes: 12345,
        sortOrder: 0,
        isPrimary: true,
        createdAt,
        updatedAt,
      },
    ];

    const result = await listWishlistItems(
      "user-1",
      { page: 1, limit: 20 },
      createRepository({
        findPageByUser: async () => ({ items: [item], total: 1 }),
      }),
    );

    expect(result.items[0]?.product.primaryImage).toEqual({
      id: "image-1",
      publicUrl:
        "https://example.supabase.co/storage/v1/object/public/product-images/products/linen-shirt.webp",
      altText: "Linen shirt front",
    });
  });
});

describe("addWishlistItem", () => {
  test("forwards the authenticated owner and reports a new entry", async () => {
    const received: unknown[] = [];
    const addItem = mock(
      async (params: { userId: string; productId: string }) => {
        received.push(params);
        return {
          status: "added",
          item: makeWishlistItem(),
          created: true,
        } satisfies AddWishlistItemRecordResult;
      },
    );

    const result = await addWishlistItem(
      "user-1",
      { productId: "product-1" },
      createRepository({ addItem }),
    );

    expect(received).toEqual([{ userId: "user-1", productId: "product-1" }]);
    expect(result.created).toBe(true);
    expect(result.item.id).toBe("wishlist-item-1");
  });

  test("returns the existing entry without reporting it as newly created", async () => {
    const result = await addWishlistItem(
      "user-1",
      { productId: "product-1" },
      createRepository({
        addItem: async () => ({
          status: "added",
          item: makeWishlistItem(),
          created: false,
        }),
      }),
    );

    expect(result.created).toBe(false);
  });

  test("maps unavailable products to not found", async () => {
    await expectApiError(
      addWishlistItem(
        "user-1",
        { productId: "product-1" },
        createRepository({
          addItem: async () => ({ status: "product_unavailable" }),
        }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product is not available.",
      },
    );
  });
});

describe("removeWishlistItem", () => {
  test("removes only with the authenticated owner scope", async () => {
    const removeItem = mock(async () => true);

    await expect(
      removeWishlistItem(
        "user-1",
        "wishlist-item-1",
        createRepository({ removeItem }),
      ),
    ).resolves.toBeUndefined();
    expect(removeItem).toHaveBeenCalledWith({
      userId: "user-1",
      itemId: "wishlist-item-1",
    });
  });

  test("hides missing or non-owned wishlist items as not found", async () => {
    await expectApiError(
      removeWishlistItem(
        "user-1",
        "other-item",
        createRepository({ removeItem: async () => false }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Wishlist item not found.",
      },
    );
  });
});

describe("getWishlistItemIdForProduct", () => {
  test("scopes membership lookup to the owner and product", async () => {
    const findItemIdByProduct = mock(async () => "wishlist-item-1");

    await expect(
      getWishlistItemIdForProduct(
        "user-1",
        "product-1",
        createRepository({ findItemIdByProduct }),
      ),
    ).resolves.toBe("wishlist-item-1");
    expect(findItemIdByProduct).toHaveBeenCalledWith({
      userId: "user-1",
      productId: "product-1",
    });
  });

  test("returns null when the product is not saved", async () => {
    await expect(
      getWishlistItemIdForProduct(
        "user-1",
        "product-1",
        createRepository({ findItemIdByProduct: async () => null }),
      ),
    ).resolves.toBeNull();
  });
});
