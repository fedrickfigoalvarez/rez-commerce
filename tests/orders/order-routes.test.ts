import { beforeEach, describe, expect, mock, test } from "bun:test";
import type {
  CreateOrderFromCartParams,
  CreateOrderRecordResult,
  OrderWithCheckoutDetails,
} from "@/lib/orders/repository";

type GuardMode = "customer" | "unauthenticated";

let guardMode: GuardMode = "customer";
let repositoryResult: CreateOrderRecordResult;
const repositoryCalls: CreateOrderFromCartParams[] = [];

process.env.SIMULATED_SHIPPING_FEE = "20000";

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

mock.module("@/lib/orders/repository", () => ({
  orderRepository: {
    createOrderFromCart: async (params: CreateOrderFromCartParams) => {
      repositoryCalls.push(params);
      return repositoryResult;
    },
  },
}));

const ordersRoute = await import("@/app/api/v1/orders/route");

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/v1/orders", {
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
      message: string;
      details?: Array<{ field: string }>;
    };
  };
}

beforeEach(() => {
  guardMode = "customer";
  repositoryCalls.length = 0;
  repositoryResult = { status: "created", order: makeOrder() };
});

describe("POST /api/v1/orders", () => {
  test("requires authentication before validating the request", async () => {
    guardMode = "unauthenticated";

    const response = await ordersRoute.POST(jsonRequest({}));

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects invalid checkout input", async () => {
    const response = await ordersRoute.POST(jsonRequest({ addressId: " " }));

    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.addressId");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("creates an order for the authenticated user and returns server totals", async () => {
    const response = await ordersRoute.POST(
      jsonRequest({ addressId: "address-1" }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        id: "order-1",
        status: "pending",
        subtotal: 518000,
        shippingFee: 20000,
        total: 538000,
        payment: { id: "payment-1", status: "pending", amount: 538000 },
        items: [
          {
            variantId: "variant-1",
            unitPrice: 259000,
            quantity: 2,
            lineTotal: 518000,
          },
        ],
      },
    });
    expect(repositoryCalls).toEqual([
      { userId: "user-1", addressId: "address-1", shippingFee: 20000 },
    ]);
  });

  test("ignores client-supplied totals, shipping fee, user id, and status", async () => {
    const response = await ordersRoute.POST(
      jsonRequest({
        addressId: "address-1",
        subtotal: 1,
        shippingFee: 0,
        total: 1,
        userId: "other-user",
        status: "paid",
      }),
    );

    expect(response.status).toBe(201);
    expect(repositoryCalls).toEqual([
      { userId: "user-1", addressId: "address-1", shippingFee: 20000 },
    ]);
  });

  test("returns not found for an address not owned by the user", async () => {
    repositoryResult = { status: "address_not_found" };

    const response = await ordersRoute.POST(
      jsonRequest({ addressId: "other-address" }),
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });

  test("rejects duplicate or empty checkout submissions with conflict", async () => {
    repositoryResult = { status: "cart_empty" };

    const response = await ordersRoute.POST(
      jsonRequest({ addressId: "address-1" }),
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error).toMatchObject({
      code: "CONFLICT",
      message: "Your cart is empty.",
    });
  });

  test("returns conflict when stock is insufficient", async () => {
    repositoryResult = {
      status: "insufficient_stock",
      productName: "Linen Shirt",
      available: 1,
      requested: 2,
    };

    const response = await ordersRoute.POST(
      jsonRequest({ addressId: "address-1" }),
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error).toMatchObject({
      code: "CONFLICT",
      message: "Only 1 unit of Linen Shirt is available.",
    });
  });
});
