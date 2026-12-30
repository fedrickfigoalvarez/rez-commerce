import { beforeEach, describe, expect, mock, test } from "bun:test";

type GuardMode = "customer" | "unauthenticated";
let guardMode: GuardMode = "customer";
let orderStatusRecord: {
  id: string;
  status: "pending" | "processing" | "cancelled";
  payment: { status: "pending" | "paid" | "failed" } | null;
} | null = null;
const repositoryCalls: Array<{ userId: string; orderId: string }> = [];

mock.module("server-only", () => ({}));
mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async () =>
        guardMode === "unauthenticated"
          ? null
          : {
              user: {
                id: "user-1",
                name: "Customer",
                email: "customer@example.com",
                role: "customer",
              },
            },
    },
  },
}));
mock.module("@/lib/payments/status-repository", () => ({
  paymentStatusRepository: {
    findOrderPaymentStatus: async (params: {
      userId: string;
      orderId: string;
    }) => {
      repositoryCalls.push(params);
      return orderStatusRecord;
    },
  },
}));

const route = await import("@/app/api/v1/orders/[id]/payment-status/route");

beforeEach(() => {
  guardMode = "customer";
  orderStatusRecord = {
    id: "order-1",
    status: "processing",
    payment: { status: "paid" },
  };
  repositoryCalls.length = 0;
});

function request(): Request {
  return new Request(
    "http://localhost/api/v1/orders/order-1/payment-status",
  );
}

describe("GET /api/v1/orders/:id/payment-status", () => {
  test("requires authentication and does not query status for guests", async () => {
    guardMode = "unauthenticated";
    const response = await route.GET(request(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("returns only the owner order server status without caching", async () => {
    const response = await route.GET(request(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      success: true,
      data: {
        orderId: "order-1",
        orderStatus: "processing",
        paymentStatus: "paid",
      },
    });
    expect(repositoryCalls).toEqual([
      { userId: "user-1", orderId: "order-1" },
    ]);
  });

  test("returns not found for another customer's order", async () => {
    orderStatusRecord = null;
    const response = await route.GET(request(), {
      params: Promise.resolve({ id: "order-1" }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" },
    });
  });

  test("validates the order id before querying", async () => {
    const response = await route.GET(request(), {
      params: Promise.resolve({ id: "a".repeat(101) }),
    });

    expect(response.status).toBe(400);
    expect(repositoryCalls).toHaveLength(0);
  });
});
