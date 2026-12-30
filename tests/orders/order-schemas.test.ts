import { describe, expect, test } from "bun:test";
import {
  adminOrderListQuerySchema,
  checkoutSchema,
  updateAdminOrderStatusSchema,
} from "@/lib/orders/schemas";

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

describe("adminOrderListQuerySchema", () => {
  test("applies pagination defaults and parses filters with a trimmed search", () => {
    const parsed = adminOrderListQuerySchema.parse({
      q: "  Ayu  ",
      status: "processing",
      paymentStatus: "paid",
      sortBy: "ignored",
    });

    expect(parsed).toEqual({
      page: 1,
      limit: 20,
      q: "Ayu",
      status: "processing",
      paymentStatus: "paid",
    });
  });

  test("rejects invalid filters, pagination, and overly long search", () => {
    const invalidQueries = [
      { status: "lost" },
      { paymentStatus: "unknown" },
      { page: "0" },
      { limit: "101" },
      { q: "a".repeat(101) },
    ];

    for (const query of invalidQueries) {
      expect(adminOrderListQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});

describe("updateAdminOrderStatusSchema", () => {
  test("accepts a fulfillment status and strips payment and identity fields", () => {
    const parsed = updateAdminOrderStatusSchema.parse({
      status: "shipped",
      paymentStatus: "paid",
      userId: "other-user",
    });

    expect(parsed).toEqual({ status: "shipped" });
  });

  test("requires a known order status", () => {
    for (const input of [
      {},
      { status: null },
      { status: "paid" },
      { status: " shipped " },
      { paymentStatus: "paid" },
    ]) {
      expect(updateAdminOrderStatusSchema.safeParse(input).success).toBe(
        false,
      );
    }
  });
});
