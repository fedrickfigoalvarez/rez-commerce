import { beforeEach, describe, expect, mock, test } from "bun:test";

const calls = {
  orderCount: [] as unknown[],
  orderFindMany: [] as unknown[],
  paymentAggregate: [] as unknown[],
  productCount: [] as unknown[],
  variantCount: [] as unknown[],
  variantFindMany: [] as unknown[],
};

let paidSum: number | null = 1500000;

mock.module("@/lib/db/prisma", () => ({
  prisma: {
    order: {
      count: async (args: unknown) => {
        calls.orderCount.push(args);
        return 4;
      },
      findMany: async (args: unknown) => {
        calls.orderFindMany.push(args);
        return [];
      },
    },
    payment: {
      aggregate: async (args: unknown) => {
        calls.paymentAggregate.push(args);
        return { _sum: { amount: paidSum } };
      },
    },
    product: {
      count: async (args: unknown) => {
        calls.productCount.push(args);
        return 7;
      },
    },
    productVariant: {
      count: async (args: unknown) => {
        calls.variantCount.push(args);
        return 2;
      },
      findMany: async (args: unknown) => {
        calls.variantFindMany.push(args);
        return [];
      },
    },
  },
}));

const { dashboardRepository } = await import(
  "@/lib/dashboard/repository"
);

beforeEach(() => {
  calls.orderCount.length = 0;
  calls.orderFindMany.length = 0;
  calls.paymentAggregate.length = 0;
  calls.productCount.length = 0;
  calls.variantCount.length = 0;
  calls.variantFindMany.length = 0;
  paidSum = 1500000;
});

describe("dashboardRepository", () => {
  test("counts orders with optional exclusive date range", async () => {
    await expect(dashboardRepository.countOrders()).resolves.toBe(4);
    expect(calls.orderCount).toEqual([{ where: undefined }]);

    const from = new Date("2026-12-01T00:00:00.000Z");
    const before = new Date("2027-01-01T00:00:00.000Z");
    await dashboardRepository.countOrders({ from, before });

    expect(calls.orderCount[1]).toEqual({
      where: { createdAt: { gte: from, lt: before } },
    });
  });

  test("sums only paid payments and scopes them through order dates", async () => {
    await expect(dashboardRepository.sumPaidRevenue()).resolves.toBe(1500000);
    expect(calls.paymentAggregate[0]).toEqual({
      _sum: { amount: true },
      where: { status: "paid" },
    });

    const from = new Date("2026-12-01T00:00:00.000Z");
    await dashboardRepository.sumPaidRevenue({ from });

    expect(calls.paymentAggregate[1]).toEqual({
      _sum: { amount: true },
      where: {
        status: "paid",
        order: { createdAt: { gte: from } },
      },
    });

    paidSum = null;
    await expect(dashboardRepository.sumPaidRevenue()).resolves.toBe(0);
  });

  test("counts products and low-stock active variants of non-archived products", async () => {
    await expect(dashboardRepository.countProducts()).resolves.toBe(7);
    await expect(dashboardRepository.countLowStockVariants()).resolves.toBe(2);

    expect(calls.variantCount[0]).toEqual({
      where: {
        isActive: true,
        stockQuantity: { lte: 5 },
        product: { status: { not: "archived" } },
      },
    });
  });

  test("selects recent orders newest first with bounded limits", async () => {
    await dashboardRepository.findRecentOrders(5);
    await dashboardRepository.findLowStockVariants(10);

    expect(calls.orderFindMany[0]).toMatchObject({
      take: 5,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        createdAt: true,
        total: true,
        status: true,
        payment: { select: { status: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });
    expect(calls.variantFindMany[0]).toMatchObject({
      take: 10,
      orderBy: [{ stockQuantity: "asc" }, { sku: "asc" }],
      where: {
        isActive: true,
        stockQuantity: { lte: 5 },
        product: { status: { not: "archived" } },
      },
    });
  });
});
