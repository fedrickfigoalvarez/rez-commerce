import { describe, expect, mock, test } from "bun:test";
import { ApiError } from "@/lib/api/errors";
import type {
  OrderPageParams,
  OrderQueryRepository,
  OrderWithCheckoutDetails,
} from "@/lib/orders/repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const { getOrderById, listOrders } = await import("@/lib/orders/service");

const createdAt = new Date("2026-12-29T10:00:00.000Z");
const updatedAt = new Date("2026-12-29T10:01:00.000Z");

function makeOrder(overrides: Partial<OrderWithCheckoutDetails> = {}) {
  return {
    id: "order-1",
    userId: "user-1",
    addressId: "address-1",
    status: "processing",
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
      status: "paid",
      amount: 538000,
      snapToken: "snap-token",
      snapRedirectUrl: "https://example.test/snap",
      providerTransactionId: "transaction-1",
      providerStatus: "settlement",
      fraudStatus: "accept",
      paymentType: "credit_card",
      paidAt: createdAt,
      failedAt: null,
      createdAt,
      updatedAt,
    },
    ...overrides,
  } satisfies OrderWithCheckoutDetails;
}

function createRepository(
  overrides: Partial<OrderQueryRepository> = {},
): OrderQueryRepository {
  return {
    findPageByUser: async () => ({ items: [], total: 0 }),
    findByIdForActor: async () => null,
    ...overrides,
  };
}

describe("listOrders", () => {
  test("returns the owner's paginated orders with item snapshots", async () => {
    const calls: OrderPageParams[] = [];
    const result = await listOrders(
      "user-1",
      { page: 2, limit: 20 },
      createRepository({
        findPageByUser: async (params) => {
          calls.push(params);
          return { items: [makeOrder()], total: 25 };
        },
      }),
    );

    expect(calls).toEqual([{ userId: "user-1", skip: 20, take: 20 }]);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 20,
      total: 25,
      totalPages: 2,
    });
    expect(result.items).toEqual([
      {
        id: "order-1",
        addressId: "address-1",
        status: "processing",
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
          status: "paid",
          amount: 538000,
        },
        createdAt: "2026-12-29T10:00:00.000Z",
        updatedAt: "2026-12-29T10:01:00.000Z",
      },
    ]);
  });
});

describe("getOrderById", () => {
  test("returns a customer's owned order detail", async () => {
    const calls: Array<{
      orderId: string;
      userId: string;
      isAdmin: boolean;
    }> = [];
    const result = await getOrderById(
      "user-1",
      "customer",
      "order-1",
      createRepository({
        findByIdForActor: async (params) => {
          calls.push(params);
          return makeOrder();
        },
      }),
    );

    expect(calls).toEqual([
      { orderId: "order-1", userId: "user-1", isAdmin: false },
    ]);
    expect(result.id).toBe("order-1");
    expect(result.payment.status).toBe("paid");
    expect(result.items[0]?.sku).toBe("LINEN-M-SAND");
  });

  test("allows an admin to read order details", async () => {
    const calls: Array<{
      orderId: string;
      userId: string;
      isAdmin: boolean;
    }> = [];
    await getOrderById(
      "admin-1",
      "admin",
      "order-1",
      createRepository({
        findByIdForActor: async (params) => {
          calls.push(params);
          return makeOrder({ userId: "other-user" });
        },
      }),
    );

    expect(calls).toEqual([
      { orderId: "order-1", userId: "admin-1", isAdmin: true },
    ]);
  });

  test("hides missing and non-owned orders", async () => {
    let caught: unknown;

    try {
      await getOrderById(
        "user-1",
        "customer",
        "other-order",
        createRepository(),
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({
      code: "NOT_FOUND",
      status: 404,
      message: "Order not found.",
    });
  });
});
