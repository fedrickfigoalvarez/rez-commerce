import { describe, expect, test } from "bun:test";
import { addCartItemSchema } from "@/lib/cart/schemas";
import { resolveCartQuantity } from "@/lib/cart/rules";

describe("addCartItemSchema", () => {
  test("trims the variant id and accepts a positive integer quantity", () => {
    expect(
      addCartItemSchema.parse({
        variantId: "  variant-1  ",
        quantity: 2,
        ignored: "value",
      }),
    ).toEqual({
      variantId: "variant-1",
      quantity: 2,
    });
  });

  test("rejects missing variant ids and non-positive or fractional quantities", () => {
    const result = addCartItemSchema.safeParse({
      variantId: " ",
      quantity: 1.5,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join("."))).toEqual([
        "variantId",
        "quantity",
      ]);
    }

    expect(
      addCartItemSchema.safeParse({ variantId: "variant-1", quantity: 0 })
        .success,
    ).toBe(false);
  });
});

describe("resolveCartQuantity", () => {
  test("allows adding within available stock", () => {
    expect(
      resolveCartQuantity({
        currentQuantity: 3,
        requestedQuantity: 4,
        stockQuantity: 12,
      }),
    ).toEqual({ ok: true, nextQuantity: 7 });
  });

  test("rejects a total quantity above stock", () => {
    expect(
      resolveCartQuantity({
        currentQuantity: 3,
        requestedQuantity: 4,
        stockQuantity: 6,
      }),
    ).toEqual({
      ok: false,
      available: 6,
      currentQuantity: 3,
    });
  });

  test("rejects out-of-stock variants and unsafe integer totals", () => {
    expect(
      resolveCartQuantity({
        currentQuantity: 0,
        requestedQuantity: 1,
        stockQuantity: 0,
      }),
    ).toEqual({
      ok: false,
      available: 0,
      currentQuantity: 0,
    });
    expect(
      resolveCartQuantity({
        currentQuantity: Number.MAX_SAFE_INTEGER,
        requestedQuantity: 1,
        stockQuantity: Number.MAX_SAFE_INTEGER,
      }).ok,
    ).toBe(false);
  });
});
