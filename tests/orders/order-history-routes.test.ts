import { beforeEach, describe, expect, mock, test } from "bun:test";
import type {
  OrderDetailParams,
  OrderPageParams,
  OrderWithCheckoutDetails,
} from "@/lib/orders/repository";

type SessionMode = "customer" | "admin" | "unauthenticated";

let sessionMode: SessionMode = "customer";
let pageResult: { items: OrderWithCheckoutDetails[]; total: number } = {
  items: [],
  total: 0,
};
let detailResult: OrderWithCheckoutDetails | null = null;
const pageCalls: OrderPageParams[] = [];
const detailCalls: OrderDetailParams[] = [];

const createdAt = new Date("2026-12-29T10:00:00.000Z");
const updatedAt = new Date("2026-12-29T10:01:00.000Z");

function makeOrder(): OrderWithCheckoutDetails {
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
  };
}

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async () => {
        if (sessionMode === "unauthenticated") {
          return null;
        }

        return {
          user: {
            id: sessionMode === "admin" ? "admin-1" : "user-1",
            name: sessionMode === "admin" ? "Admin" : "Customer",
            email: "person@example.com",
            role: sessionMode,
          },
        };
      },
    },
  },
}));

mock.module("@/lib/orders/repository", () => ({
  orderQueryRepository: {
    findPageByUser: async (params: OrderPageParams) => {
      pageCalls.push(params);
      return pageResult;
    },
    findByIdForActor: async (params: OrderDetailParams) => {
      detailCalls.push(params);
      return detailResult;
    },
  },
}));

const ordersRoute = await import("@/app/api/v1/orders/route");
const orderDetailRoute = await import("@/app/api/v1/orders/[id]/route");

function listRequest(query = ""): Request {
  return new Request(`http://localhost/api/v1/orders${query}`);
}

function detailRequest(id = "order-1"): Request {
  return new Request(`http://localhost/api/v1/orders/${id}`);
}

beforeEach(() => {
  sessionMode = "customer";
  pageResult = { items: [], total: 0 };
  detailResult = null;
  pageCalls.length = 0;
  detailCalls.length = 0;
});

describe("GET /api/v1/orders", () => {
  test("requires authentication before validating or querying", async () => {
    sessionMode = "unauthenticated";

    const response = await ordersRoute.GET(listRequest("?page=0"));

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    expect(pageCalls).toHaveLength(0);
  });

  test("returns only the authenticated user's paginated orders", async () => {
    pageResult = { items: [makeOrder()], total: 21 };

    const response = await ordersRoute.GET(listRequest("?page=2&limit=20"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: [
        {
          id: "order-1",
          status: "processing",
          total: 538000,
          payment: { status: "paid" },
          items: [
            {
              productName: "Linen Shirt",
              sku: "LINEN-M-SAND",
              quantity: 2,
            },
          ],
        },
      ],
      meta: {
        pagination: { page: 2, limit: 20, total: 21, totalPages: 2 },
      },
    });
    expect(pageCalls).toEqual([
      { userId: "user-1", skip: 20, take: 20 },
    ]);
  });

  test("rejects invalid pagination query parameters", async () => {
    const response = await ordersRoute.GET(listRequest("?page=0&limit=101"));

    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details.map((detail: { field?: string }) => detail.field)).toEqual([
      "query.page",
      "query.limit",
    ]);
    expect(pageCalls).toHaveLength(0);
  });
});

describe("GET /api/v1/orders/:id", () => {
  test("requires authentication before querying details", async () => {
    sessionMode = "unauthenticated";

    const response = await orderDetailRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(detailCalls).toHaveLength(0);
  });

  test("validates the order id before querying", async () => {
    const response = await orderDetailRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: " " }),
    });

    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).error.details[0].field).toBe("params.id");
    expect(detailCalls).toHaveLength(0);
  });

  test("returns the owner's order detail with server snapshots", async () => {
    detailResult = makeOrder();

    const response = await orderDetailRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        id: "order-1",
        status: "processing",
        subtotal: 518000,
        shippingFee: 20000,
        total: 538000,
        shipping: {
          recipientName: "Ayu Lestari",
          addressLine: "Jl. Melati No. 12",
        },
        items: [
          {
            productName: "Linen Shirt",
            sku: "LINEN-M-SAND",
            unitPrice: 259000,
            quantity: 2,
            lineTotal: 518000,
          },
        ],
        payment: { status: "paid", amount: 538000 },
      },
    });
    expect(detailCalls).toEqual([
      { orderId: "order-1", userId: "user-1", isAdmin: false },
    ]);
  });

  test("forwards admin role when an admin reads order detail", async () => {
    sessionMode = "admin";
    detailResult = makeOrder();

    const response = await orderDetailRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(200);
    expect(detailCalls).toEqual([
      { orderId: "order-1", userId: "admin-1", isAdmin: true },
    ]);
  });

  test("returns not found for missing and non-owned orders", async () => {
    detailResult = null;

    const response = await orderDetailRoute.GET(detailRequest("other-order"), {
      params: Promise.resolve({ id: "other-order" }),
    });

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND", message: "Order not found." },
    });
  });
});
