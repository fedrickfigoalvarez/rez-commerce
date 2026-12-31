import { describe, expect, mock, test } from "bun:test";
import type {
  DashboardLowStockVariantRecord,
  DashboardOrderDateRange,
  DashboardRecentOrderRecord,
  DashboardRepository,
} from "@/lib/dashboard/repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const { getAdminDashboardSummary } = await import(
  "@/lib/dashboard/service"
);

const createdAt = new Date("2026-12-29T10:00:00.000Z");

function makeRecentOrder(
  overrides: {
    id?: string;
    paymentStatus?: "paid" | null;
  } = {},
): DashboardRecentOrderRecord {
  return {
    id: overrides.id ?? "order-1",
    createdAt,
    total: 538000,
    status: "processing",
    payment:
      overrides.paymentStatus === null
        ? null
        : { status: overrides.paymentStatus ?? "paid" },
    user: {
      id: "user-1",
      name: "Ayu Lestari",
      email: "ayu@example.com",
    },
  };
}

function makeLowStockVariant(): DashboardLowStockVariantRecord {
  return {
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
  };
}

function createRepository(
  calls: Array<{ method: string; args: unknown[] }>,
  overrides: Partial<DashboardRepository> = {},
): DashboardRepository {
  return {
    countOrders: async (...args) => {
      calls.push({ method: "countOrders", args });
      return 12;
    },
    sumPaidRevenue: async (...args) => {
      calls.push({ method: "sumPaidRevenue", args });
      return 4320000;
    },
    countProducts: async (...args) => {
      calls.push({ method: "countProducts", args });
      return 8;
    },
    countLowStockVariants: async (...args) => {
      calls.push({ method: "countLowStockVariants", args });
      return 3;
    },
    findRecentOrders: async (...args) => {
      calls.push({ method: "findRecentOrders", args });
      return [makeRecentOrder()];
    },
    findLowStockVariants: async (...args) => {
      calls.push({ method: "findLowStockVariants", args });
      return [makeLowStockVariant()];
    },
    ...overrides,
  };
}

describe("getAdminDashboardSummary", () => {
  test("returns metrics and current operational lists without a date filter", async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const result = await getAdminDashboardSummary(
      {},
      createRepository(calls),
    );

    expect(result).toEqual({
      period: { from: null, to: null },
      metrics: {
        totalOrders: 12,
        paidRevenue: 4320000,
        productCount: 8,
        lowStockVariantCount: 3,
      },
      recentOrders: [
        {
          id: "order-1",
          createdAt: "2026-12-29T10:00:00.000Z",
          total: 538000,
          status: "processing",
          paymentStatus: "paid",
          customer: {
            id: "user-1",
            name: "Ayu Lestari",
            email: "ayu@example.com",
          },
        },
      ],
      lowStockVariants: [
        {
          id: "variant-1",
          productId: "product-1",
          productName: "Linen Shirt",
          productStatus: "active",
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
          stockQuantity: 2,
        },
      ],
    });
    expect(calls).toContainEqual({
      method: "countOrders",
      args: [undefined],
    });
    expect(calls).toContainEqual({
      method: "sumPaidRevenue",
      args: [undefined],
    });
    expect(calls).toContainEqual({
      method: "findRecentOrders",
      args: [5],
    });
    expect(calls).toContainEqual({
      method: "findLowStockVariants",
      args: [10],
    });
  });

  test("applies inclusive UTC day boundaries only to order metrics", async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const result = await getAdminDashboardSummary(
      { from: "2026-12-01", to: "2026-12-31" },
      createRepository(calls),
    );
    const expectedRange: DashboardOrderDateRange = {
      from: new Date("2026-12-01T00:00:00.000Z"),
      before: new Date("2027-01-01T00:00:00.000Z"),
    };

    expect(result.period).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(calls).toContainEqual({
      method: "countOrders",
      args: [expectedRange],
    });
    expect(calls).toContainEqual({
      method: "sumPaidRevenue",
      args: [expectedRange],
    });
    expect(calls).toContainEqual({
      method: "countProducts",
      args: [],
    });
    expect(calls).toContainEqual({
      method: "countLowStockVariants",
      args: [],
    });
  });

  test("supports open-ended ranges and maps missing payments to null", async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const result = await getAdminDashboardSummary(
      { from: "2026-12-15" },
      createRepository(calls, {
        findRecentOrders: async () => [makeRecentOrder({ paymentStatus: null })],
      }),
    );

    expect(calls).toContainEqual({
      method: "countOrders",
      args: [{ from: new Date("2026-12-15T00:00:00.000Z") }],
    });
    expect(result.recentOrders[0]?.paymentStatus).toBeNull();

    const toOnlyCalls: Array<{ method: string; args: unknown[] }> = [];
    await getAdminDashboardSummary(
      { to: "2026-12-31" },
      createRepository(toOnlyCalls),
    );
    expect(toOnlyCalls).toContainEqual({
      method: "countOrders",
      args: [{ before: new Date("2027-01-01T00:00:00.000Z") }],
    });
  });

  test("converts low-year date filters without JavaScript year-offset behavior", async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];

    await getAdminDashboardSummary(
      { from: "0099-02-28", to: "0099-02-28" },
      createRepository(calls),
    );

    expect(calls).toContainEqual({
      method: "countOrders",
      args: [
        {
          from: new Date("0099-02-28T00:00:00.000Z"),
          before: new Date("0099-03-01T00:00:00.000Z"),
        },
      ],
    });
  });
});
