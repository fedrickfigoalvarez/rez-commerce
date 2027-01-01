import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { ProductWithSummary } from "@/lib/products/repository";

const calls = {
  reviewGroupBy: [] as unknown[],
  orderItemGroupBy: [] as unknown[],
  orderItemFindMany: [] as unknown[],
  productFindMany: [] as unknown[],
};

let ratingGroups: Array<{
  productId: string;
  _avg: { rating: number | null };
  _count: { _all: number };
}> = [];
let bestSellingGroups: Array<{
  productId: string;
  _sum: { quantity: number | null };
}> = [];
let distinctSoldProducts: Array<{ productId: string }> = [];
let bestSellingProducts: ProductWithSummary[] = [];

mock.module("@/lib/db/prisma", () => ({
  prisma: {
    $transaction: async (operations: Promise<unknown>[]) =>
      Promise.all(operations),
    review: {
      groupBy: async (args: unknown) => {
        calls.reviewGroupBy.push(args);
        return ratingGroups;
      },
    },
    orderItem: {
      groupBy: async (args: unknown) => {
        calls.orderItemGroupBy.push(args);
        return bestSellingGroups;
      },
      findMany: async (args: unknown) => {
        calls.orderItemFindMany.push(args);
        return distinctSoldProducts;
      },
    },
    product: {
      findMany: async (args: unknown) => {
        calls.productFindMany.push(args);
        return bestSellingProducts;
      },
    },
  },
}));

const { productRepository } = await import(
  "@/lib/products/repository"
);

beforeEach(() => {
  calls.reviewGroupBy.length = 0;
  calls.orderItemGroupBy.length = 0;
  calls.orderItemFindMany.length = 0;
  calls.productFindMany.length = 0;
  ratingGroups = [];
  bestSellingGroups = [];
  distinctSoldProducts = [];
  bestSellingProducts = [];
});

describe("productRepository.findPublishedRatingSummaries", () => {
  test("aggregates only published reviews and rounds averages", async () => {
    ratingGroups = [
      {
        productId: "product-1",
        _avg: { rating: 4.666666 },
        _count: { _all: 3 },
      },
      {
        productId: "product-2",
        _avg: { rating: null },
        _count: { _all: 0 },
      },
    ];

    await expect(
      productRepository.findPublishedRatingSummaries([
        "product-1",
        "product-1",
        "product-2",
      ]),
    ).resolves.toEqual({
      "product-1": { averageRating: 4.67, reviewCount: 3 },
      "product-2": { averageRating: null, reviewCount: 0 },
    });
    expect(calls.reviewGroupBy).toEqual([
      {
        by: ["productId"],
        where: {
          productId: { in: ["product-1", "product-2"] },
          status: "published",
        },
        _avg: { rating: true },
        _count: { _all: true },
      },
    ]);
  });

  test("skips the query when no product ids are provided", async () => {
    await expect(
      productRepository.findPublishedRatingSummaries([]),
    ).resolves.toEqual({});
    expect(calls.reviewGroupBy).toEqual([]);
  });
});

describe("productRepository.findBestSellingPublicPage", () => {
  test("ranks active products by quantities in paid orders", async () => {
    const productOne = { id: "product-1", name: "Linen Shirt" };
    const productTwo = { id: "product-2", name: "Field Jacket" };
    bestSellingGroups = [
      { productId: "product-2", _sum: { quantity: 8 } },
      { productId: "product-1", _sum: { quantity: 5 } },
    ];
    distinctSoldProducts = [
      { productId: "product-2" },
      { productId: "product-1" },
      { productId: "product-3" },
    ];
    bestSellingProducts = [
      productOne,
      productTwo,
    ] as unknown as ProductWithSummary[];

    const result = await productRepository.findBestSellingPublicPage({
      skip: 4,
      take: 4,
    });

    expect(result.items.map((product) => product.id)).toEqual([
      "product-2",
      "product-1",
    ]);
    expect(result.total).toBe(3);
    expect(calls.orderItemGroupBy).toEqual([
      {
        by: ["productId"],
        where: {
          order: { payment: { status: "paid" } },
          product: { status: "active" },
        },
        _sum: { quantity: true },
        orderBy: [{ _sum: { quantity: "desc" } }, { productId: "asc" }],
        skip: 4,
        take: 4,
      },
    ]);
    expect(calls.orderItemFindMany).toEqual([
      {
        where: {
          order: { payment: { status: "paid" } },
          product: { status: "active" },
        },
        distinct: ["productId"],
        select: { productId: true },
      },
    ]);
    expect(calls.productFindMany[0]).toMatchObject({
      where: { id: { in: ["product-2", "product-1"] }, status: "active" },
    });
  });

  test("returns an empty page without loading products when nothing sold", async () => {
    distinctSoldProducts = [];

    await expect(
      productRepository.findBestSellingPublicPage({ skip: 0, take: 4 }),
    ).resolves.toEqual({ items: [], total: 0 });
    expect(calls.productFindMany).toEqual([]);
  });
});
