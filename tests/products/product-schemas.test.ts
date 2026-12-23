import { describe, expect, test } from "bun:test";
import {
  adminProductListQuerySchema,
  createProductSchema,
  productIdentifierParamSchema,
  productListQuerySchema,
  updateProductSchema,
} from "@/lib/products/schemas";

describe("productListQuerySchema", () => {
  test("applies pagination and sorting defaults", () => {
    expect(productListQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sortBy: "createdAt",
      order: "desc",
    });
  });

  test("parses and trims supported filters and sorting", () => {
    expect(
      productListQuerySchema.parse({
        page: "2",
        limit: "10",
        q: "  linen  ",
        category: "  shirts  ",
        minPrice: "100000",
        maxPrice: "500000",
        size: " M ",
        color: " Olive ",
        sortBy: "basePrice",
        order: "asc",
        ignored: "value",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      q: "linen",
      category: "shirts",
      minPrice: 100000,
      maxPrice: 500000,
      size: "M",
      color: "Olive",
      sortBy: "basePrice",
      order: "asc",
    });
  });

  test.each([
    { minPrice: "-1" },
    { minPrice: "abc" },
    { minPrice: "10.5" },
    { maxPrice: "-1" },
    { minPrice: "500", maxPrice: "100" },
    { category: "Invalid Category" },
    { size: " " },
    { color: "a".repeat(51) },
    { q: "a".repeat(101) },
    { sortBy: "status" },
    { order: "newest" },
    { page: "0" },
    { limit: "101" },
  ])("rejects invalid query input %j", (input) => {
    expect(productListQuerySchema.safeParse(input).success).toBe(false);
  });
});

describe("adminProductListQuerySchema", () => {
  test("accepts an optional status filter with pagination defaults", () => {
    expect(adminProductListQuerySchema.parse({ status: "draft" })).toEqual({
      page: 1,
      limit: 20,
      status: "draft",
      sortBy: "createdAt",
      order: "desc",
    });
    expect(adminProductListQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sortBy: "createdAt",
      order: "desc",
    });
  });

  test.each([
    { status: "published" },
    { category: "Invalid Category" },
    { sortBy: "status" },
    { order: "newest" },
    { limit: "101" },
  ])("rejects invalid admin query input %j", (input) => {
    expect(adminProductListQuerySchema.safeParse(input).success).toBe(false);
  });
});

describe("createProductSchema", () => {
  test("accepts valid input, defaults status, and strips unknown fields", () => {
    expect(
      createProductSchema.parse({
        categoryId: " category-1 ",
        name: "  Linen Shirt  ",
        slug: "  linen-shirt  ",
        description: "  Breathable shirt.  ",
        basePrice: 249000,
        id: "forged-id",
      }),
    ).toEqual({
      categoryId: "category-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
      description: "Breathable shirt.",
      basePrice: 249000,
      status: "draft",
    });
  });

  test.each([
    { categoryId: "", name: "Shirt", slug: "shirt", basePrice: 1 },
    { categoryId: "cat", name: " ", slug: "shirt", basePrice: 1 },
    { categoryId: "cat", name: "Shirt", slug: "Shirt", basePrice: 1 },
    { categoryId: "cat", name: "Shirt", slug: "shirt", basePrice: -1 },
    { categoryId: "cat", name: "Shirt", slug: "shirt", basePrice: 1.5 },
    {
      categoryId: "cat",
      name: "Shirt",
      slug: "shirt",
      basePrice: 2_147_483_648,
    },
    {
      categoryId: "cat",
      name: "Shirt",
      slug: "shirt",
      basePrice: 1,
      status: "published",
    },
    {
      categoryId: "cat",
      name: "Shirt",
      slug: "shirt",
      basePrice: 1,
      description: "a".repeat(5001),
    },
  ])("rejects invalid input %j", (input) => {
    expect(createProductSchema.safeParse(input).success).toBe(false);
  });
});

describe("updateProductSchema", () => {
  test("accepts a single field and nullable description", () => {
    expect(updateProductSchema.parse({ basePrice: 100000 })).toEqual({
      basePrice: 100000,
    });
    expect(updateProductSchema.parse({ description: null })).toEqual({
      description: null,
    });
    expect(updateProductSchema.parse({ status: "archived" })).toEqual({
      status: "archived",
    });
  });

  test("rejects empty or unknown-only updates", () => {
    expect(updateProductSchema.safeParse({}).success).toBe(false);
    expect(updateProductSchema.safeParse({ unknown: true }).success).toBe(false);
  });

  test("rejects invalid update values", () => {
    expect(updateProductSchema.safeParse({ slug: "Bad Slug" }).success).toBe(
      false,
    );
    expect(updateProductSchema.safeParse({ basePrice: -1 }).success).toBe(false);
    expect(updateProductSchema.safeParse({ categoryId: null }).success).toBe(
      false,
    );
  });
});

describe("productIdentifierParamSchema", () => {
  test("accepts trimmed ids and slugs within the limit", () => {
    expect(
      productIdentifierParamSchema.parse({ id: "  linen-shirt  " }),
    ).toEqual({ id: "linen-shirt" });
  });

  test("rejects empty or overlong identifiers", () => {
    expect(productIdentifierParamSchema.safeParse({ id: " " }).success).toBe(
      false,
    );
    expect(
      productIdentifierParamSchema.safeParse({ id: "a".repeat(151) }).success,
    ).toBe(false);
  });
});
