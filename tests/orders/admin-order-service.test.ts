import { describe, expect, mock, test } from "bun:test";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  AdminOrderPageParams,
  AdminOrderRecord,
  AdminOrderRepository,
  UpdateOrderStatusParams,
} from "@/lib/orders/repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const {
  getAdminOrderById,
  listAdminOrders,
  updateAdminOrderStatus,
} = await import("@/lib/orders/admin-service");

const createdAt = new Date("2026-12-29T10:00:00.000Z");
const updatedAt = new Date("2026-12-29T10:01:00.000Z");

function makeAdminOrder(
  overrides: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
  } = {},
): AdminOrderRecord {
  return {
    id: "order-1",
    userId: "user-1",
    addressId: "address-1",
    status: overrides.status ?? "processing",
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
      status: overrides.paymentStatus ?? "paid",
      amount: 538000,
      snapToken: null,
      snapRedirectUrl: null,
      providerTransactionId: null,
      providerStatus: null,
      fraudStatus: null,
      paymentType: null,
      paidAt: createdAt,
      failedAt: null,
      createdAt,
      updatedAt,
    },
    user: {
      id: "user-1",
      name: "Ayu Lestari",
      email: "ayu@example.com",
    },
  };
}

function createRepository(
  overrides: Partial<AdminOrderRepository> = {},
): AdminOrderRepository {
  return {
    findPage: async () => ({ items: [], total: 0 }),
    findById: async () => null,
    updateStatusIfCurrent: async () => null,
    ...overrides,
  };
}

async function expectApiError(
  action: Promise<unknown>,
  code: ApiErrorCode,
  status: ApiErrorStatus,
  message?: string,
) {
  const error = await action.then(
    () => {
      throw new Error("Expected an API error.");
    },
    (caught: unknown) => caught,
  );

  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).code).toBe(code);
  expect((error as ApiError).status).toBe(status);

  if (message) {
    expect((error as ApiError).message).toBe(message);
  }
}

describe("listAdminOrders", () => {
  test("returns all matching orders with customer details and pagination", async () => {
    const calls: AdminOrderPageParams[] = [];
    const result = await listAdminOrders(
      {
        page: 2,
        limit: 20,
        status: "processing",
        paymentStatus: "paid",
        q: "Ayu",
      },
      createRepository({
        findPage: async (params) => {
          calls.push(params);
          return { items: [makeAdminOrder()], total: 25 };
        },
      }),
    );

    expect(calls).toEqual([
      {
        skip: 20,
        take: 20,
        q: "Ayu",
        status: "processing",
        paymentStatus: "paid",
      },
    ]);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 20,
      total: 25,
      totalPages: 2,
    });
    expect(result.items[0]).toMatchObject({
      id: "order-1",
      status: "processing",
      customer: {
        id: "user-1",
        name: "Ayu Lestari",
        email: "ayu@example.com",
      },
      payment: { status: "paid", amount: 538000 },
    });
  });
});

describe("getAdminOrderById", () => {
  test("returns admin order detail with customer", async () => {
    const result = await getAdminOrderById(
      "order-1",
      createRepository({
        findById: async () => makeAdminOrder(),
      }),
    );

    expect(result.customer.email).toBe("ayu@example.com");
    expect(result.items[0]?.sku).toBe("LINEN-M-SAND");
  });

  test("returns not found for a missing order", async () => {
    await expectApiError(
      getAdminOrderById("missing", createRepository()),
      "NOT_FOUND",
      404,
      "Order not found.",
    );
  });
});

describe("updateAdminOrderStatus", () => {
  test("allows processing to shipped without changing payment status", async () => {
    const updates: UpdateOrderStatusParams[] = [];
    let current = makeAdminOrder({
      status: "processing",
      paymentStatus: "paid",
    });
    const repository = createRepository({
      findById: async () => current,
      updateStatusIfCurrent: async (params) => {
        updates.push(params);
        current = makeAdminOrder({ status: "shipped", paymentStatus: "paid" });
        return current;
      },
    });

    const result = await updateAdminOrderStatus(
      "order-1",
      { status: "shipped" },
      repository,
    );

    expect(updates).toEqual([
      {
        orderId: "order-1",
        expectedStatus: "processing",
        nextStatus: "shipped",
      },
    ]);
    expect(result.status).toBe("shipped");
    expect(result.payment.status).toBe("paid");
  });

  test("allows shipped to delivered", async () => {
    const updates: UpdateOrderStatusParams[] = [];
    const repository = createRepository({
      findById: async () => makeAdminOrder({ status: "shipped" }),
      updateStatusIfCurrent: async (params) => {
        updates.push(params);
        return makeAdminOrder({ status: "delivered" });
      },
    });

    const result = await updateAdminOrderStatus(
      "order-1",
      { status: "delivered" },
      repository,
    );

    expect(updates).toEqual([
      {
        orderId: "order-1",
        expectedStatus: "shipped",
        nextStatus: "delivered",
      },
    ]);
    expect(result.status).toBe("delivered");
  });

  test("rejects every transition outside the admin fulfillment flow", async () => {
    const cases: Array<[OrderStatus, OrderStatus]> = [
      ["pending", "processing"],
      ["pending", "shipped"],
      ["pending", "delivered"],
      ["pending", "cancelled"],
      ["processing", "pending"],
      ["processing", "processing"],
      ["processing", "delivered"],
      ["processing", "cancelled"],
      ["shipped", "processing"],
      ["shipped", "shipped"],
      ["shipped", "cancelled"],
      ["delivered", "shipped"],
      ["delivered", "delivered"],
      ["cancelled", "processing"],
      ["cancelled", "shipped"],
    ];

    for (const [from, to] of cases) {
      let updateCalled = false;
      const repository = createRepository({
        findById: async () => makeAdminOrder({ status: from }),
        updateStatusIfCurrent: async () => {
          updateCalled = true;
          return makeAdminOrder({ status: to });
        },
      });

      await expectApiError(
        updateAdminOrderStatus("order-1", { status: to }, repository),
        "INVALID_STATUS_TRANSITION",
        409,
      );
      expect(updateCalled).toBe(false);
    }
  });

  test("returns not found before validating transitions for a missing order", async () => {
    await expectApiError(
      updateAdminOrderStatus(
        "missing",
        { status: "shipped" },
        createRepository(),
      ),
      "NOT_FOUND",
      404,
    );
  });

  test("rejects when another update changes the status before the conditional write", async () => {
    let reads = 0;
    const repository = createRepository({
      findById: async () => {
        reads += 1;
        return makeAdminOrder({
          status: reads === 1 ? "processing" : "shipped",
        });
      },
      updateStatusIfCurrent: async () => null,
    });

    await expectApiError(
      updateAdminOrderStatus("order-1", { status: "shipped" }, repository),
      "INVALID_STATUS_TRANSITION",
      409,
    );
    expect(reads).toBe(2);
  });

  test("returns not found when the order disappears before the conditional write", async () => {
    let reads = 0;
    const repository = createRepository({
      findById: async () => {
        reads += 1;
        return reads === 1 ? makeAdminOrder() : null;
      },
      updateStatusIfCurrent: async () => null,
    });

    await expectApiError(
      updateAdminOrderStatus("order-1", { status: "shipped" }, repository),
      "NOT_FOUND",
      404,
    );
  });
});
