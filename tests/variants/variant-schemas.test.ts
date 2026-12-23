import { describe, expect, test } from "bun:test";
import {
  createVariantSchema,
  updateVariantSchema,
} from "@/lib/variants/schemas";

describe("createVariantSchema", () => {
  test("accepts valid input, trims values, applies defaults, and strips unknown fields", () => {
    expect(
      createVariantSchema.parse({
        sku: "  LINEN-M-SAND  ",
        size: " M ",
        colorName: " Sand ",
        colorCode: " #D8C3A5 ",
        id: "forged-id",
        productId: "forged-product",
      }),
    ).toEqual({
      sku: "LINEN-M-SAND",
      size: "M",
      colorName: "Sand",
      colorCode: "#D8C3A5",
      priceAdjustment: 0,
      stockQuantity: 0,
      isActive: true,
    });
  });

  test("accepts null colorCode", () => {
    expect(
      createVariantSchema.parse({
        sku: "LINEN-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: null,
      }).colorCode,
    ).toBeNull();
  });

  test.each([
    { sku: "", size: "M", colorName: "Sand" },
    { sku: "a".repeat(101), size: "M", colorName: "Sand" },
    { sku: "SKU", size: " ", colorName: "Sand" },
    { sku: "SKU", size: "M", colorName: "a".repeat(51) },
    { sku: "SKU", size: "M", colorName: "Sand", colorCode: "D8C3A5" },
    { sku: "SKU", size: "M", colorName: "Sand", colorCode: "#FFF" },
    { sku: "SKU", size: "M", colorName: "Sand", priceAdjustment: -1 },
    { sku: "SKU", size: "M", colorName: "Sand", priceAdjustment: 1.5 },
    { sku: "SKU", size: "M", colorName: "Sand", stockQuantity: -1 },
    { sku: "SKU", size: "M", colorName: "Sand", stockQuantity: 1.5 },
    { sku: "SKU", size: "M", colorName: "Sand", isActive: "false" },
  ])("rejects invalid input %j", (input) => {
    expect(createVariantSchema.safeParse(input).success).toBe(false);
  });
});

describe("updateVariantSchema", () => {
  test("accepts a single field and nullable color code", () => {
    expect(updateVariantSchema.parse({ stockQuantity: 10 })).toEqual({
      stockQuantity: 10,
    });
    expect(updateVariantSchema.parse({ colorCode: null })).toEqual({
      colorCode: null,
    });
    expect(updateVariantSchema.parse({ isActive: false })).toEqual({
      isActive: false,
    });
  });

  test("rejects empty, unknown-only, and invalid updates", () => {
    expect(updateVariantSchema.safeParse({}).success).toBe(false);
    expect(updateVariantSchema.safeParse({ unknown: true }).success).toBe(false);
    expect(updateVariantSchema.safeParse({ stockQuantity: -1 }).success).toBe(
      false,
    );
    expect(updateVariantSchema.safeParse({ colorCode: "red" }).success).toBe(
      false,
    );
  });
});
