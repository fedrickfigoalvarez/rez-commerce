import { beforeEach, describe, expect, mock, test } from "bun:test";

type SessionMode = "admin" | "customer" | "unauthenticated";

let sessionMode: SessionMode = "admin";
const orderCountCalls: unknown[] = [];
const orderFindManyCalls: unknown[] = [];
const paymentAggregateCalls: unknown[] = [];
const productCountCalls: unknown[] = [];
const variantCountCalls: unknown[] = [];
const variantFindManyCalls: unknown[] = [];

const createdAt = new Date("2026-12-29T10:00:00.000Z");

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({
  prisma: {
    order: {
      count: async (args: unknown) => {
        orderCountCalls.push(args);
        return 12;
      },
      findMany: async (args: unknown) => {
        orderFindManyCalls.push(args);
        return [
          {
            id: "order-1",
            createdAt,
            total: 538000,
            status: "processing",
            payment: { status: "paid" },
            user: {
              id: "user-1",
              name: "Ayu Lestari",
              email: "ayu@example.com",
            },
          },
        ];
      },
    },
    payment: {
      aggregate: async (args: unknown) => {
        paymentAggregateCalls.push(args);
        return { _sum: { amount: 4320000 } };
      },
    },
    product: {
      count: async (args: unknown) => {
        productCountCalls.push(args);
        return 8;
      },
    },
    productVariant: {
      count: async (args: unknown) => {
        variantCountCalls.push(args);
        return 3;
      },
      findMany: async (args: unknown) => {
        variantFindManyCalls.push(args);
        return [
          {
            id: "variant-1",
            productId: "product-1",
            sku: "LINEN-M-SAND",
            size: "M",
            colorName: "Sand",
            stockQuantity: 2,
            product: {
              id: "product-1",
              name: "Linen Shirt",
              status: "active",
            },
          },
        ];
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

const dashboardRoute = await import("@/app/api/v1/admin/dashboard/route");

function dashboardRequest(query = ""): Request {
  return new Request(`http://localhost/api/v1/admin/dashboard${query}`);
}

function resetCalls(): void {
  orderCountCalls.length = 0;
  orderFindManyCalls.length = 0;
  paymentAggregateCalls.length = 0;
  productCountCalls.length = 0;
  variantCountCalls.length = 0;
  variantFindManyCalls.length = 0;
}

function expectNoQueries(): void {
  expect(orderCountCalls).toHaveLength(0);
  expect(orderFindManyCalls).toHaveLength(0);
  expect(paymentAggregateCalls).toHaveLength(0);
  expect(productCountCalls).toHaveLength(0);
  expect(variantCountCalls).toHaveLength(0);
  expect(variantFindManyCalls).toHaveLength(0);
}

beforeEach(() => {
  sessionMode = "admin";
  resetCalls();
});

describe("GET /api/v1/admin/dashboard", () => {
  test("rejects guests before validating or querying", async () => {
    sessionMode = "unauthenticated";

    const response = await dashboardRoute.GET(dashboardRequest("?from=bad"));

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    expectNoQueries();
  });

  test("rejects authenticated non-admin customers", async () => {
    sessionMode = "customer";

    const response = await dashboardRoute.GET(dashboardRequest());

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).error.code).toBe("FORBIDDEN");
    expectNoQueries();
  });

  test("rejects invalid and reversed date ranges before querying", async () => {
    const invalidDate = await dashboardRoute.GET(
      dashboardRequest("?from=2026-02-30"),
    );
    const reversed = await dashboardRoute.GET(
      dashboardRequest("?from=2026-12-31&to=2026-12-01"),
    );

    expect(invalidDate.status).toBe(400);
    expect((await invalidDate.json()).error.code).toBe("VALIDATION_ERROR");
    expect(reversed.status).toBe(400);
    const body = await reversed.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toContainEqual({
      field: "query.to",
      message: "End date must be on or after start date.",
    });
    expectNoQueries();
  });

  test("returns database-backed metrics, recent orders, and low-stock variants", async () => {
    const response = await dashboardRoute.GET(
      dashboardRequest("?from=2026-12-01&to=2026-12-31&ignored=1"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({
      period: { from: "2026-12-01", to: "2026-12-31" },
      metrics: {
        totalOrders: 12,
        paidRevenue: 4320000,
        productCount: 8,
        lowStockVariantCount: 3,
      },
    });
    expect(body.data.recentOrders[0]).toMatchObject({
      id: "order-1",
      paymentStatus: "paid",
      customer: { email: "ayu@example.com" },
    });
    expect(body.data.lowStockVariants[0]).toMatchObject({
      id: "variant-1",
      productName: "Linen Shirt",
      stockQuantity: 2,
    });

    expect(orderCountCalls[0]).toEqual({
      where: {
        createdAt: {
          gte: new Date("2026-12-01T00:00:00.000Z"),
          lt: new Date("2027-01-01T00:00:00.000Z"),
        },
      },
    });
    expect(paymentAggregateCalls[0]).toEqual({
      _sum: { amount: true },
      where: {
        status: "paid",
        order: {
          createdAt: {
            gte: new Date("2026-12-01T00:00:00.000Z"),
            lt: new Date("2027-01-01T00:00:00.000Z"),
          },
        },
      },
    });
  });
});
