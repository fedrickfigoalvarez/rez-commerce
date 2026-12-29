import { describe, expect, test } from "bun:test";
import { checkoutSchema } from "@/lib/orders/schemas";

describe("checkoutSchema", () => {
  test("trims the address id and strips client-supplied totals and identity", () => {
    const parsed = checkoutSchema.parse({
      addressId: "  address-1  ",
      subtotal: 1,
      shippingFee: 0,
      total: 1,
      userId: "someone-else",
      status: "paid",
    });

    expect(parsed).toEqual({ addressId: "address-1" });
  });

  test("requires an address id", () => {
    for (const input of [{}, { addressId: "   " }, { addressId: null }]) {
      expect(checkoutSchema.safeParse(input).success).toBe(false);
    }
  });

  test("rejects an address id longer than 100 characters", () => {
    expect(
      checkoutSchema.safeParse({ addressId: "a".repeat(101) }).success,
    ).toBe(false);
  });
});
