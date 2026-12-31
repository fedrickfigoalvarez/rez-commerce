import { describe, expect, test } from "bun:test";
import { addWishlistItemSchema } from "@/lib/wishlist/schemas";

describe("addWishlistItemSchema", () => {
  test("trims the product id and strips unknown fields", () => {
    expect(
      addWishlistItemSchema.parse({
        productId: "  product-1  ",
        userId: "attacker-user",
      }),
    ).toEqual({ productId: "product-1" });
  });

  test.each([
    [{}, "productId"],
    [{ productId: "   " }, "productId"],
    [{ productId: "a".repeat(101) }, "productId"],
    [{ productId: 123 }, "productId"],
  ])("rejects invalid input %j", (input, field) => {
    const result = addWishlistItemSchema.safeParse(input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(
        true,
      );
    }
  });
});
