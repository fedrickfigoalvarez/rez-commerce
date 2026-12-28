import { describe, expect, mock, test } from "bun:test";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  AddCartItemRecordResult,
  CartItemWithDetails,
  CartRepository,
} from "@/lib/cart/repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/storage/service", () => ({
  getProductImagePublicUrl: (objectKey: string) =>
    `https://example.supabase.co/storage/v1/object/public/product-images/${objectKey}`,
}));

const { addCartItem, getCart, removeCartItem, updateCartItem } = await import(
  "@/lib/cart/service"
);

const createdAt = new Date("2026-12-21T10:00:00.000Z");
const updatedAt = new Date("2026-12-21T11:00:00.000Z");

function makeCartItem(): CartItemWithDetails {
  return {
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
}

function createRepository(
  result: AddCartItemRecordResult,
  overrides: Partial<CartRepository> = {},
): CartRepository {
  return {
    findItems: async () => [],
    addItem: async () => result,
    updateItem: async () => ({ status: "not_found" }),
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

describe("addCartItem", () => {
  test("forwards the user id and returns server-derived prices", async () => {
    let received: unknown;
    const repository: CartRepository = {
      findItems: async () => [],
      addItem: async (params) => {
        received = params;
        return {
          status: "added",
          item: makeCartItem(),
          created: true,
        };
      },
      updateItem: async () => ({ status: "not_found" }),
      removeItem: async () => false,
    };

    const result = await addCartItem(
      "user-1",
      { variantId: "variant-1", quantity: 2 },
      repository,
    );

    expect(received).toEqual({
      userId: "user-1",
      variantId: "variant-1",
      quantity: 2,
    });
    expect(result).toEqual({
      created: true,
      item: {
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
  });

  test("reports merged items as not newly created", async () => {
    const result = await addCartItem(
      "user-1",
      { variantId: "variant-1", quantity: 1 },
      createRepository({
        status: "added",
        item: makeCartItem(),
        created: false,
      }),
    );

    expect(result.created).toBe(false);
  });

  test("maps unavailable variants to not found", async () => {
    await expectApiError(
      addCartItem(
        "user-1",
        { variantId: "variant-1", quantity: 1 },
        createRepository({ status: "variant_unavailable" }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product variant is not available.",
      },
    );
  });

  test("maps zero remaining stock to an out-of-stock conflict", async () => {
    await expectApiError(
      addCartItem(
        "user-1",
        { variantId: "variant-1", quantity: 1 },
        createRepository({
          status: "insufficient_stock",
          available: 2,
          currentQuantity: 2,
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "This product variant is out of stock.",
      },
    );
  });

  test("reports the remaining quantity when a request exceeds stock", async () => {
    await expectApiError(
      addCartItem(
        "user-1",
        { variantId: "variant-1", quantity: 4 },
        createRepository({
          status: "insufficient_stock",
          available: 5,
          currentQuantity: 3,
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Only 2 units are available.",
      },
    );
  });

  test("uses singular wording when one unit remains", async () => {
    await expectApiError(
      addCartItem(
        "user-1",
        { variantId: "variant-1", quantity: 2 },
        createRepository({
          status: "insufficient_stock",
          available: 3,
          currentQuantity: 2,
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Only 1 unit is available.",
      },
    );
  });
});

describe("getCart", () => {
  test("returns server-priced items, item count, and subtotal", async () => {
    const result = await getCart(
      "user-1",
      createRepository(
        { status: "variant_unavailable" },
        { findItems: async (userId) => (userId === "user-1" ? [makeCartItem()] : []) },
      ),
    );

    expect(result).toMatchObject({
      totalItems: 2,
      subtotal: 518000,
      items: [{ unitPrice: 259000, lineTotal: 518000 }],
    });
  });

  test("returns an empty cart when customer has no cart yet", async () => {
    await expect(
      getCart("user-1", createRepository({ status: "variant_unavailable" })),
    ).resolves.toEqual({ items: [], totalItems: 0, subtotal: 0 });
  });

  test("includes the primary product image summary for cart rows", async () => {
    const item = makeCartItem();
    item.variant.product.images = [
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

    const result = await getCart(
      "user-1",
      createRepository(
        { status: "variant_unavailable" },
        { findItems: async () => [item] },
      ),
    );

    expect(result.items[0]?.product.primaryImage).toEqual({
      id: "image-1",
      publicUrl:
        "https://example.supabase.co/storage/v1/object/public/product-images/products/linen-shirt.webp",
      altText: "Linen shirt front",
    });
  });
});

describe("updateCartItem", () => {
  test("uses authenticated owner and returns recalculated price", async () => {
    let received: unknown;
    const item = makeCartItem();
    const result = await updateCartItem(
      "user-1",
      "cart-item-1",
      { quantity: 3 },
      createRepository(
        { status: "variant_unavailable" },
        {
          updateItem: async (params) => {
            received = params;
            return { status: "updated", item: { ...item, quantity: 3 } };
          },
        },
      ),
    );

    expect(received).toEqual({ userId: "user-1", itemId: "cart-item-1", quantity: 3 });
    expect(result).toMatchObject({ quantity: 3, unitPrice: 259000, lineTotal: 777000 });
  });

  test("maps missing or unavailable items to not found", async () => {
    for (const status of ["not_found", "variant_unavailable"] as const) {
      await expectApiError(
        updateCartItem(
          "user-1",
          "cart-item-1",
          { quantity: 1 },
          createRepository(
            { status: "variant_unavailable" },
            { updateItem: async () => ({ status }) },
          ),
        ),
        {
          code: "NOT_FOUND",
          status: 404,
          message:
            status === "not_found"
              ? "Cart item not found."
              : "Product variant is not available.",
        },
      );
    }
  });

  test("rejects quantity above stock", async () => {
    await expectApiError(
      updateCartItem(
        "user-1",
        "cart-item-1",
        { quantity: 3 },
        createRepository(
          { status: "variant_unavailable" },
          { updateItem: async () => ({ status: "insufficient_stock", available: 2 }) },
        ),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Only 2 units are available.",
      },
    );
  });
});

describe("removeCartItem", () => {
  test("removes only via authenticated owner scope", async () => {
    let received: unknown;
    await expect(
      removeCartItem(
        "user-1",
        "cart-item-1",
        createRepository(
          { status: "variant_unavailable" },
          {
            removeItem: async (params) => {
              received = params;
              return true;
            },
          },
        ),
      ),
    ).resolves.toBeUndefined();
    expect(received).toEqual({ userId: "user-1", itemId: "cart-item-1" });
  });

  test("maps items outside the user's cart to not found", async () => {
    await expectApiError(
      removeCartItem("user-1", "other-item", createRepository({ status: "variant_unavailable" })),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Cart item not found.",
      },
    );
  });
});
