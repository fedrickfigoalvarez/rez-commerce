import { describe, expect, test } from "bun:test";
import type { ProductVariantDto } from "@/lib/products/service";
import {
  findVariantForSelection,
  getInitialVariantSelection,
  getProductColorOptions,
  getProductSizeOptions,
  getSizeSelectionForColor,
  isVariantAvailable,
} from "@/lib/storefront/product-variants";

const createdAt = "2026-12-21T10:00:00.000Z";
const updatedAt = "2026-12-21T11:00:00.000Z";

function makeVariant(
  overrides: Partial<ProductVariantDto> = {},
): ProductVariantDto {
  return {
    id: "variant-1",
    productId: "product-1",
    sku: "LINEN-M-SAND",
    size: "M",
    colorName: "Sand",
    colorCode: "#D8C3A5",
    priceAdjustment: 10000,
    finalPrice: 259000,
    stockQuantity: 4,
    isActive: true,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

const sandMedium = makeVariant();
const sandLarge = makeVariant({
  id: "variant-2",
  sku: "LINEN-L-SAND",
  size: "L",
  stockQuantity: 0,
});
const blackSmall = makeVariant({
  id: "variant-3",
  sku: "LINEN-S-BLACK",
  size: "S",
  colorName: "Black",
  colorCode: "#1A1A1A",
});
const inactiveVariant = makeVariant({
  id: "variant-4",
  sku: "LINEN-XL-SAND",
  size: "XL",
  colorName: "Sand",
  isActive: false,
});

describe("product variant availability and options", () => {
  test("treats only active variants with positive stock as available", () => {
    expect(isVariantAvailable(sandMedium)).toBe(true);
    expect(isVariantAvailable(sandLarge)).toBe(false);
    expect(isVariantAvailable(inactiveVariant)).toBe(false);
  });

  test("lists active colors and sizes without duplicates or inactive variants", () => {
    const variants = [
      sandMedium,
      sandLarge,
      blackSmall,
      inactiveVariant,
      makeVariant({
        id: "variant-5",
        colorName: "Sand",
        colorCode: null,
        size: "S",
      }),
    ];

    expect(getProductColorOptions(variants)).toEqual([
      { name: "Sand", code: "#D8C3A5" },
      { name: "Black", code: "#1A1A1A" },
    ]);
    expect(getProductSizeOptions(variants)).toEqual(["M", "L", "S"]);
  });

  test("initial selection prefers an in-stock active variant", () => {
    expect(
      getInitialVariantSelection([sandLarge, inactiveVariant, blackSmall]),
    ).toEqual({
      colorName: "Black",
      size: "S",
    });
  });

  test("initial selection falls back to the first active variant when all are out of stock", () => {
    expect(
      getInitialVariantSelection([
        inactiveVariant,
        { ...sandLarge, id: "variant-6", size: "XL" },
      ]),
    ).toEqual({
      colorName: "Sand",
      size: "XL",
    });
    expect(getInitialVariantSelection([inactiveVariant])).toBeNull();
  });

  test("matches only the explicit color and size selection", () => {
    const variants = [sandMedium, sandLarge, blackSmall, inactiveVariant];

    expect(
      findVariantForSelection(variants, { colorName: "Sand", size: "M" }),
    ).toBe(sandMedium);
    expect(
      findVariantForSelection(variants, { colorName: "Sand", size: "XL" }),
    ).toBeNull();
    expect(
      findVariantForSelection(variants, { colorName: "Black", size: "L" }),
    ).toBeNull();
    expect(findVariantForSelection(variants, null)).toBeNull();
  });

  test("keeps the selected size when the new color has stock in that size", () => {
    const variants = [
      sandMedium,
      blackSmall,
      makeVariant({
        id: "variant-7",
        sku: "LINEN-M-BLACK",
        size: "M",
        colorName: "Black",
      }),
    ];

    expect(getSizeSelectionForColor(variants, "Black", "M")).toEqual({
      colorName: "Black",
      size: "M",
    });
  });

  test("selects an in-stock size when the preferred size is unavailable for the color", () => {
    const variants = [
      sandMedium,
      blackSmall,
      makeVariant({
        id: "variant-8",
        sku: "LINEN-M-BLACK",
        size: "M",
        colorName: "Black",
        stockQuantity: 0,
      }),
    ];

    expect(getSizeSelectionForColor(variants, "Black", "M")).toEqual({
      colorName: "Black",
      size: "S",
    });
  });

  test("returns an out-of-stock selection when no size is available for the color", () => {
    const variants = [
      sandMedium,
      makeVariant({
        id: "variant-9",
        sku: "LINEN-S-BLACK",
        size: "S",
        colorName: "Black",
        stockQuantity: 0,
      }),
    ];

    expect(getSizeSelectionForColor(variants, "Black", "M")).toEqual({
      colorName: "Black",
      size: "S",
    });
    expect(getSizeSelectionForColor(variants, "Unknown")).toBeNull();
  });
});
