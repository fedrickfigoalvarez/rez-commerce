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

const { addCartItem } = await import("@/lib/cart/service");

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
      },
    },
  };
}

function createRepository(
  result: AddCartItemRecordResult,
): CartRepository {
  return {
    addItem: async () => result,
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
      addItem: async (params) => {
        received = params;
        return {
          status: "added",
          item: makeCartItem(),
          created: true,
        };
      },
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
