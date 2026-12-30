import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { OrderWithCheckoutDetails } from "@/lib/orders/repository";

const findManyCalls: unknown[] = [];
const countCalls: unknown[] = [];
const findFirstCalls: unknown[] = [];
let pageItems: OrderWithCheckoutDetails[] = [];
let pageTotal = 0;
let detailResult: OrderWithCheckoutDetails | null = null;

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
      findFirst: async (args: unknown) => {
        findFirstCalls.push(args);
        return detailResult;
      },
    },
  },
}));

const { orderQueryRepository } = await import("@/lib/orders/repository");

const include = {
  items: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
  payment: true,
};

beforeEach(() => {
  findManyCalls.length = 0;
  countCalls.length = 0;
  findFirstCalls.length = 0;
  pageItems = [];
  pageTotal = 0;
  detailResult = null;
});

describe("orderQueryRepository.findPageByUser", () => {
  test("lists only the owner's orders newest first with pagination and snapshots", async () => {
    pageItems = [];
    pageTotal = 25;

    const result = await orderQueryRepository.findPageByUser({
      userId: "user-1",
      skip: 20,
      take: 20,
    });

    expect(result).toEqual({ items: [], total: 25 });
    expect(findManyCalls).toEqual([
      {
        where: { userId: "user-1" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: 20,
        take: 20,
        include,
      },
    ]);
    expect(countCalls).toEqual([{ where: { userId: "user-1" } }]);
  });
});

describe("orderQueryRepository.findByIdForActor", () => {
  test("filters order detail by owner for customers", async () => {
    await orderQueryRepository.findByIdForActor({
      orderId: "order-1",
      userId: "user-1",
      isAdmin: false,
    });

    expect(findFirstCalls).toEqual([
      {
        where: { id: "order-1", userId: "user-1" },
        include,
      },
    ]);
  });

  test("allows admins to read any order detail by id", async () => {
    await orderQueryRepository.findByIdForActor({
      orderId: "order-1",
      userId: "admin-1",
      isAdmin: true,
    });

    expect(findFirstCalls).toEqual([
      {
        where: { id: "order-1" },
        include,
      },
    ]);
  });

  test("returns null for a missing or non-owned order", async () => {
    detailResult = null;

    const result = await orderQueryRepository.findByIdForActor({
      orderId: "missing-order",
      userId: "user-1",
      isAdmin: false,
    });

    expect(result).toBeNull();
  });
});
