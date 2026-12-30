import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { AdminOrderRecord } from "@/lib/orders/repository";

const findManyCalls: unknown[] = [];
const countCalls: unknown[] = [];
const findUniqueCalls: unknown[] = [];
const updateManyCalls: unknown[] = [];
let pageItems: AdminOrderRecord[] = [];
let pageTotal = 0;
let findUniqueResult: AdminOrderRecord | null = null;
let updateCount = 1;

mock.module("@/lib/db/prisma", () => ({
  prisma: {
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
    order: {
      findMany: async (args: unknown) => {
        findManyCalls.push(args);
        return pageItems;
      },
      count: async (args: unknown) => {
        countCalls.push(args);
        return pageTotal;
      },
      findUnique: async (args: unknown) => {
        findUniqueCalls.push(args);
        return findUniqueResult;
      },
      updateMany: async (args: unknown) => {
        updateManyCalls.push(args);
        return { count: updateCount };
      },
    },
  },
}));

const { adminOrderRepository } = await import("@/lib/orders/repository");

const include = {
  items: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
  payment: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
};

beforeEach(() => {
  findManyCalls.length = 0;
  countCalls.length = 0;
  findUniqueCalls.length = 0;
  updateManyCalls.length = 0;
  pageItems = [];
  pageTotal = 0;
  findUniqueResult = null;
  updateCount = 1;
});

describe("adminOrderRepository.findPage", () => {
  test("filters all orders by status, payment status, and search while paginating", async () => {
    pageTotal = 42;

    const result = await adminOrderRepository.findPage({
      skip: 20,
      take: 20,
      q: "Ayu",
      status: "processing",
      paymentStatus: "paid",
    });

    expect(result).toEqual({ items: [], total: 42 });
    const expectedWhere = {
      status: "processing",
      payment: { is: { status: "paid" } },
      OR: [
        { id: { contains: "Ayu", mode: "insensitive" } },
        {
          shippingRecipientName: { contains: "Ayu", mode: "insensitive" },
        },
        { shippingPhoneNumber: { contains: "Ayu", mode: "insensitive" } },
        { user: { name: { contains: "Ayu", mode: "insensitive" } } },
        { user: { email: { contains: "Ayu", mode: "insensitive" } } },
      ],
    };

    expect(findManyCalls).toEqual([
      {
        where: expectedWhere,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: 20,
        take: 20,
        include,
      },
    ]);
    expect(countCalls).toEqual([{ where: expectedWhere }]);
  });

  test("lists all orders newest first when no filters are supplied", async () => {
    await adminOrderRepository.findPage({ skip: 0, take: 20 });

    expect(findManyCalls).toEqual([
      {
        where: {},
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: 0,
        take: 20,
        include,
      },
    ]);
    expect(countCalls).toEqual([{ where: {} }]);
  });
});

describe("adminOrderRepository.findById", () => {
  test("loads order details with customer and snapshots", async () => {
    await adminOrderRepository.findById("order-1");

    expect(findUniqueCalls).toEqual([
      {
        where: { id: "order-1" },
        include,
      },
    ]);
  });
});

describe("adminOrderRepository.updateStatusIfCurrent", () => {
  test("updates only the order status when the expected status still matches", async () => {
    await adminOrderRepository.updateStatusIfCurrent({
      orderId: "order-1",
      expectedStatus: "processing",
      nextStatus: "shipped",
    });

    expect(updateManyCalls).toEqual([
      {
        where: { id: "order-1", status: "processing" },
        data: { status: "shipped" },
      },
    ]);
    expect(findUniqueCalls).toEqual([
      {
        where: { id: "order-1" },
        include,
      },
    ]);
  });

  test("returns null without reading when the conditional update loses a race", async () => {
    updateCount = 0;

    const result = await adminOrderRepository.updateStatusIfCurrent({
      orderId: "order-1",
      expectedStatus: "processing",
      nextStatus: "shipped",
    });

    expect(result).toBeNull();
    expect(findUniqueCalls).toHaveLength(0);
  });
});
