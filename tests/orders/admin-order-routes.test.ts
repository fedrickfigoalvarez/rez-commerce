import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import type { AdminOrderRecord } from "@/lib/orders/repository";

type SessionMode = "admin" | "customer" | "unauthenticated";

let sessionMode: SessionMode = "admin";
let pageResult: { items: AdminOrderRecord[]; total: number } = {
  items: [],
  total: 0,
};
let detailResult: AdminOrderRecord | null = null;
let updatedResult: AdminOrderRecord | null = null;
let hasUpdated = false;
const findManyCalls: unknown[] = [];
const countCalls: unknown[] = [];
const findUniqueCalls: unknown[] = [];
const updateManyCalls: unknown[] = [];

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
      status: overrides.paymentStatus ?? "pending",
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
    user: {
      id: "user-1",
      name: "Ayu Lestari",
      email: "ayu@example.com",
    },
  };
}

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({
  prisma: {
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
    order: {
      findMany: async (args: unknown) => {
        findManyCalls.push(args);
        return pageResult.items;
      },
      count: async (args: unknown) => {
        countCalls.push(args);
        return pageResult.total;
      },
      findUnique: async (args: unknown) => {
        findUniqueCalls.push(args);
        return hasUpdated ? updatedResult : detailResult;
      },
      updateMany: async (args: unknown) => {
        updateManyCalls.push(args);
        hasUpdated = true;
        return { count: 1 };
      },
    },
  },
}));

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

mock.module("@/lib/auth/guards", () => {
  class AuthGuardError extends Error {
    readonly code: "UNAUTHENTICATED" | "FORBIDDEN";

    constructor(code: "UNAUTHENTICATED" | "FORBIDDEN", message: string) {
      super(message);
      this.name = "AuthGuardError";
      this.code = code;
    }
  }

  async function requireRequestUser(request: Request) {
    const { auth } = await import("@/lib/auth/auth");
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session) {
      throw new AuthGuardError(
        "UNAUTHENTICATED",
        "Authentication is required.",
      );
    }

    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role === "admin" ? "admin" : "customer",
    };
  }

  async function requireRequestAdmin(request: Request) {
    const user = await requireRequestUser(request);

    if (user.role !== "admin") {
      throw new AuthGuardError("FORBIDDEN", "Admin access is required.");
    }

    return user;
  }

  return {
    AuthGuardError,
    requireRequestUser,
    requireRequestAdmin,
  };
});

const adminOrdersRoute = await import("@/app/api/v1/admin/orders/route");
const adminOrderRoute = await import("@/app/api/v1/admin/orders/[id]/route");
const adminOrderStatusRoute = await import(
  "@/app/api/v1/admin/orders/[id]/status/route"
);

function listRequest(query = ""): Request {
  return new Request(`http://localhost/api/v1/admin/orders${query}`);
}

function detailRequest(id = "order-1"): Request {
  return new Request(`http://localhost/api/v1/admin/orders/${id}`);
}

function statusRequest(body: unknown, id = "order-1"): Request {
  return new Request(`http://localhost/api/v1/admin/orders/${id}/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  sessionMode = "admin";
  pageResult = { items: [], total: 0 };
  detailResult = null;
  updatedResult = null;
  hasUpdated = false;
  findManyCalls.length = 0;
  countCalls.length = 0;
  findUniqueCalls.length = 0;
  updateManyCalls.length = 0;
});

describe("GET /api/v1/admin/orders", () => {
  test("rejects guests before validating or querying", async () => {
    sessionMode = "unauthenticated";

    const response = await adminOrdersRoute.GET(listRequest("?page=0"));

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    expect(findManyCalls).toHaveLength(0);
  });

  test("rejects authenticated non-admin customers", async () => {
    sessionMode = "customer";

    const response = await adminOrdersRoute.GET(listRequest());

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).error.code).toBe("FORBIDDEN");
    expect(findManyCalls).toHaveLength(0);
  });

  test("lists and filters all orders with pagination and customer details", async () => {
    pageResult = { items: [makeAdminOrder()], total: 25 };

    const response = await adminOrdersRoute.GET(
      listRequest(
        "?page=2&limit=10&status=processing&paymentStatus=pending&q=%20Ayu%20",
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(findManyCalls[0]).toMatchObject({
      where: {
        status: "processing",
        payment: { is: { status: "pending" } },
        OR: expect.arrayContaining([
          { shippingRecipientName: { contains: "Ayu", mode: "insensitive" } },
        ]),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: 10,
      take: 10,
    });
    expect(countCalls[0]).toMatchObject({
      where: { status: "processing" },
    });
    expect(await response.json()).toMatchObject({
      success: true,
      data: [
        {
          id: "order-1",
          status: "processing",
          customer: {
            id: "user-1",
            name: "Ayu Lestari",
            email: "ayu@example.com",
          },
          payment: { status: "pending", amount: 538000 },
        },
      ],
      meta: {
        pagination: { page: 2, limit: 10, total: 25, totalPages: 3 },
      },
    });
  });

  test("rejects invalid order and payment status filters", async () => {
    const response = await adminOrdersRoute.GET(
      listRequest("?status=lost&paymentStatus=unknown"),
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(
      body.error.details.map((detail: { field?: string }) => detail.field),
    ).toEqual(["query.status", "query.paymentStatus"]);
    expect(findManyCalls).toHaveLength(0);
  });
});

describe("GET /api/v1/admin/orders/:id", () => {
  test("rejects non-admin access to order details", async () => {
    sessionMode = "customer";

    const response = await adminOrderRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(403);
    expect(findUniqueCalls).toHaveLength(0);
  });

  test("validates the order id before querying", async () => {
    const response = await adminOrderRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: " " }),
    });

    expect(response.status).toBe(400);
    expect((await response.json()).error.details[0].field).toBe("params.id");
    expect(findUniqueCalls).toHaveLength(0);
  });

  test("returns order details with customer information", async () => {
    detailResult = makeAdminOrder();

    const response = await adminOrderRoute.GET(detailRequest(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        id: "order-1",
        status: "processing",
        customer: { name: "Ayu Lestari", email: "ayu@example.com" },
        items: [{ productName: "Linen Shirt", sku: "LINEN-M-SAND" }],
        payment: { status: "pending", amount: 538000 },
      },
    });
    expect(findUniqueCalls).toHaveLength(1);
  });

  test("returns not found for a missing order", async () => {
    const response = await adminOrderRoute.GET(detailRequest("missing"), {
      params: Promise.resolve({ id: "missing" }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND", message: "Order not found." },
    });
  });
});

describe("PATCH /api/v1/admin/orders/:id/status", () => {
  test("rejects guests and non-admin customers before reading the body", async () => {
    sessionMode = "unauthenticated";
    const guestResponse = await adminOrderStatusRoute.PATCH(
      statusRequest({ status: "shipped" }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(guestResponse.status).toBe(401);
    expect(guestResponse.headers.get("Cache-Control")).toBe("private, no-store");

    sessionMode = "customer";
    const customerResponse = await adminOrderStatusRoute.PATCH(
      statusRequest({ status: "shipped" }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(customerResponse.status).toBe(403);
    expect((await customerResponse.json()).error.code).toBe("FORBIDDEN");
    expect(findUniqueCalls).toHaveLength(0);
    expect(updateManyCalls).toHaveLength(0);
  });

  test("updates fulfillment status and ignores client-supplied payment status", async () => {
    detailResult = makeAdminOrder({
      status: "processing",
      paymentStatus: "pending",
    });
    updatedResult = makeAdminOrder({
      status: "shipped",
      paymentStatus: "pending",
    });

    const response = await adminOrderStatusRoute.PATCH(
      statusRequest({
        status: "shipped",
        paymentStatus: "paid",
        userId: "other-user",
      }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(updateManyCalls).toEqual([
      {
        where: { id: "order-1", status: "processing" },
        data: { status: "shipped" },
      },
    ]);
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        id: "order-1",
        status: "shipped",
        payment: { status: "pending" },
      },
    });
  });

  test("rejects invalid status transitions with conflict", async () => {
    detailResult = makeAdminOrder({ status: "pending" });

    const response = await adminOrderStatusRoute.PATCH(
      statusRequest({ status: "shipped" }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      success: false,
      error: {
        code: "INVALID_STATUS_TRANSITION",
        message: "Order status cannot transition from pending to shipped.",
      },
    });
    expect(updateManyCalls).toHaveLength(0);
  });

  test("does not allow changing only the payment status", async () => {
    const response = await adminOrderStatusRoute.PATCH(
      statusRequest({ paymentStatus: "paid" }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details[0].field).toBe("body.status");
    expect(findUniqueCalls).toHaveLength(0);
    expect(updateManyCalls).toHaveLength(0);
  });

  test("rejects unknown status values", async () => {
    const response = await adminOrderStatusRoute.PATCH(
      statusRequest({ status: "refunded" }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.details[0].field).toBe("body.status");
    expect(findUniqueCalls).toHaveLength(0);
  });

  test("requires a JSON request body", async () => {
    const response = await adminOrderStatusRoute.PATCH(
      new Request("http://localhost/api/v1/admin/orders/order-1/status", {
        method: "PATCH",
        headers: { "content-type": "text/plain" },
        body: "shipped",
      }),
      { params: Promise.resolve({ id: "order-1" }) },
    );

    expect(response.status).toBe(415);
    expect((await response.json()).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  test("returns not found for a missing order", async () => {
    const response = await adminOrderStatusRoute.PATCH(
      statusRequest({ status: "shipped" }, "missing"),
      { params: Promise.resolve({ id: "missing" }) },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" },
    });
    expect(updateManyCalls).toHaveLength(0);
  });
});
