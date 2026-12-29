import { describe, expect, mock, test } from "bun:test";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  CreateOrderFromCartParams,
  OrderRepository,
  OrderWithCheckoutDetails,
} from "@/lib/orders/repository";

process.env.SIMULATED_SHIPPING_FEE = "20000";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const { createOrder } = await import("@/lib/orders/service");

const createdAt = new Date("2026-12-29T10:00:00.000Z");
const updatedAt = new Date("2026-12-29T10:01:00.000Z");

function makeOrder(): OrderWithCheckoutDetails {
  return {
    id: "order-1",
    userId: "user-1",
    addressId: "address-1",
    status: "pending",
    subtotal: 518000,
    shippingFee: 20000,
    total: 538000,
    shippingRecipientName: "Ayu Lestari",
    shippingPhoneNumber: "+62 812-3456-7890",
    shippingAddressLine: "Jl. Melati No. 12",
    shippingCity: "Bandung",
    shippingProvince: "Jawa Barat",
    shippingPostalCode: "40115",
    shippingNotes: null,
    stockRestoredAt: null,
    createdAt,
    updatedAt,
    items: [
      {
        id: "order-item-1",
        orderId: "order-1",
        productId: "product-1",
        variantId: "variant-1",
        productName: "Linen Shirt",
        sku: "LINEN-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: "#D8C3A5",
        unitPrice: 259000,
        quantity: 2,
        lineTotal: 518000,
        createdAt,
      },
    ],
    payment: {
      id: "payment-1",
      orderId: "order-1",
      status: "pending",
      amount: 538000,
      snapToken: null,
      snapRedirectUrl: null,
      providerTransactionId: null,
      providerStatus: null,
      fraudStatus: null,
      paymentType: null,
      paidAt: null,
      failedAt: null,
      createdAt,
      updatedAt,
    },
  };
}

function createRepository(
  result: Awaited<ReturnType<OrderRepository["createOrderFromCart"]>>,
  onCall?: (params: CreateOrderFromCartParams) => void,
): OrderRepository {
  return {
    createOrderFromCart: async (params) => {
      onCall?.(params);
      return result;
    },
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

describe("createOrder", () => {
  test("forwards the authenticated user, address, and configured shipping fee", async () => {
    let received: CreateOrderFromCartParams | undefined;
    const result = await createOrder(
      "user-1",
      { addressId: "address-1" },
      createRepository(
        { status: "created", order: makeOrder() },
        (params) => {
          received = params;
        },
      ),
    );

    expect(received).toEqual({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });
    expect(result).toEqual({
      id: "order-1",
      addressId: "address-1",
      status: "pending",
      subtotal: 518000,
      shippingFee: 20000,
      total: 538000,
      shipping: {
        recipientName: "Ayu Lestari",
        phoneNumber: "+62 812-3456-7890",
        addressLine: "Jl. Melati No. 12",
        city: "Bandung",
        province: "Jawa Barat",
        postalCode: "40115",
        notes: null,
      },
      items: [
        {
          id: "order-item-1",
          productId: "product-1",
          variantId: "variant-1",
          productName: "Linen Shirt",
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
          colorCode: "#D8C3A5",
          unitPrice: 259000,
          quantity: 2,
          lineTotal: 518000,
        },
      ],
      payment: {
        id: "payment-1",
        status: "pending",
        amount: 538000,
      },
      createdAt: "2026-12-29T10:00:00.000Z",
      updatedAt: "2026-12-29T10:01:00.000Z",
    });
  });

  test("hides shipping addresses not owned by the current user", async () => {
    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "other-address" },
        createRepository({ status: "address_not_found" }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Shipping address not found.",
      },
    );
  });

  test("rejects an empty cart with conflict", async () => {
    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "address-1" },
        createRepository({ status: "cart_empty" }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Your cart is empty.",
      },
    );
  });

  test("reports unavailable products with conflict", async () => {
    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "address-1" },
        createRepository({
          status: "item_unavailable",
          productName: "Linen Shirt",
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message:
          "Linen Shirt is no longer available. Remove it from your cart to continue.",
      },
    );
  });

  test("reports insufficient stock with product name and remaining quantity", async () => {
    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "address-1" },
        createRepository({
          status: "insufficient_stock",
          productName: "Linen Shirt",
          available: 1,
          requested: 2,
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Only 1 unit of Linen Shirt is available.",
      },
    );

    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "address-1" },
        createRepository({
          status: "insufficient_stock",
          productName: "Linen Shirt",
          available: 0,
          requested: 2,
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Linen Shirt is out of stock.",
      },
    );
  });

  test("maps stock contention and amount overflow to conflict", async () => {
    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "address-1" },
        createRepository({ status: "stock_conflict" }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message:
          "Stock changed during checkout. Please review your cart and try again.",
      },
    );

    await expectApiError(
      createOrder(
        "user-1",
        { addressId: "address-1" },
        createRepository({ status: "amount_out_of_range" }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Order total exceeds the supported limit.",
      },
    );
  });
});
