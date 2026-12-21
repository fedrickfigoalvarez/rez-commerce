import { describe, expect, test } from "bun:test";
import {
  createCategorySchema,
  updateCategorySchema,
} from "@/lib/categories/schemas";

describe("createCategorySchema", () => {
  test("accepts and trims valid category input", () => {
    expect(
      createCategorySchema.parse({
        name: "  Outerwear  ",
        slug: "  outerwear  ",
        description: "  Jackets and coats  ",
      }),
    ).toEqual({
      name: "Outerwear",
      slug: "outerwear",
      description: "Jackets and coats",
    });
  });

  test("allows omitted or null description", () => {
    expect(
      createCategorySchema.parse({ name: "Shirts", slug: "shirts" }),
    ).toEqual({ name: "Shirts", slug: "shirts" });
    expect(
      createCategorySchema.parse({
        name: "Shirts",
        slug: "shirts",
        description: null,
      }),
    ).toEqual({ name: "Shirts", slug: "shirts", description: null });
  });

  test("strips unknown fields", () => {
    expect(
      createCategorySchema.parse({
        name: "Shirts",
        slug: "shirts",
        isActive: false,
        id: "forged-id",
      }),
    ).toEqual({ name: "Shirts", slug: "shirts" });
  });

  test.each([
    { name: "", slug: "shirts" },
    { name: "   ", slug: "shirts" },
    { name: "a".repeat(101), slug: "shirts" },
    { name: "Shirts", slug: "" },
    { name: "Shirts", slug: "Shirts" },
    { name: "Shirts", slug: "two words" },
    { name: "Shirts", slug: "-shirts" },
    { name: "Shirts", slug: "shirts-" },
    { name: "Shirts", slug: "two--words" },
    { name: "Shirts", slug: "a".repeat(121) },
    { name: "Shirts", slug: "shirts", description: "a".repeat(1001) },
    { name: 123, slug: "shirts" },
  ])("rejects invalid input %j", (input) => {
    expect(createCategorySchema.safeParse(input).success).toBe(false);
  });
});

describe("updateCategorySchema", () => {
  test("accepts a single field", () => {
    expect(updateCategorySchema.parse({ name: " New Name " })).toEqual({
      name: "New Name",
    });
    expect(updateCategorySchema.parse({ description: null })).toEqual({
      description: null,
    });
    expect(updateCategorySchema.parse({ isActive: false })).toEqual({
      isActive: false,
    });
  });

  test("rejects an empty update or unknown-only payload", () => {
    expect(updateCategorySchema.safeParse({}).success).toBe(false);
    expect(updateCategorySchema.safeParse({ unknown: true }).success).toBe(
      false,
    );
  });

  test("rejects invalid field values", () => {
    expect(updateCategorySchema.safeParse({ slug: "Invalid Slug" }).success).toBe(
      false,
    );
    expect(updateCategorySchema.safeParse({ isActive: "false" }).success).toBe(
      false,
    );
    expect(
      updateCategorySchema.safeParse({ description: "a".repeat(1001) }).success,
    ).toBe(false);
  });
});
