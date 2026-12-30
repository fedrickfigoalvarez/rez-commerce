import { describe, expect, test } from "bun:test";
import type { OrderStatus } from "@/generated/prisma/client";
import { getShippingConfig } from "@/lib/orders/config";
import {
  MAX_ORDER_AMOUNT,
  calculateCheckoutLinePricing,
  calculateCheckoutTotals,
  getAllowedAdminOrderStatusTransition,
  isAllowedAdminOrderStatusTransition,
} from "@/lib/orders/rules";

describe("calculateCheckoutLinePricing", () => {
  test("calculates unit price and line total from database prices", () => {
    expect(
      calculateCheckoutLinePricing({
        basePrice: 249000,
        priceAdjustment: 10000,
        quantity: 2,
      }),
    ).toEqual({ ok: true, unitPrice: 259000, lineTotal: 518000 });
  });

  test("rejects non-positive quantities", () => {
    for (const quantity of [0, -1, 1.5]) {
      expect(
        calculateCheckoutLinePricing({
          basePrice: 249000,
          priceAdjustment: 0,
          quantity,
        }),
      ).toEqual({ ok: false });
    }
  });

  test("rejects prices and totals beyond the database integer range", () => {
    expect(
      calculateCheckoutLinePricing({
        basePrice: MAX_ORDER_AMOUNT,
        priceAdjustment: 1,
        quantity: 1,
      }),
    ).toEqual({ ok: false });
    expect(
      calculateCheckoutLinePricing({
        basePrice: 100000,
        priceAdjustment: 0,
        quantity: 1000000,
      }),
    ).toEqual({ ok: false });
  });
});

describe("calculateCheckoutTotals", () => {
  test("sums server-calculated lines and the shipping fee", () => {
    expect(calculateCheckoutTotals([518000, 259000], 20000)).toEqual({
      ok: true,
      subtotal: 777000,
      total: 797000,
    });
  });

  test("rejects totals beyond the database integer range", () => {
    expect(
      calculateCheckoutTotals([MAX_ORDER_AMOUNT, 1], 0),
    ).toEqual({ ok: false });
    expect(
      calculateCheckoutTotals([MAX_ORDER_AMOUNT], 1),
    ).toEqual({ ok: false });
  });

  test("rejects negative or non-integer shipping fees", () => {
    expect(calculateCheckoutTotals([100000], -1)).toEqual({ ok: false });
    expect(calculateCheckoutTotals([100000], 1.5)).toEqual({ ok: false });
  });
});

describe("getShippingConfig", () => {
  test("reads the flat shipping fee from the environment", () => {
    expect(
      getShippingConfig({ SIMULATED_SHIPPING_FEE: " 20000 " }),
    ).toEqual({ flatRate: 20000 });
  });

  test("accepts zero as a valid simulated fee", () => {
    expect(getShippingConfig({ SIMULATED_SHIPPING_FEE: "0" })).toEqual({
      flatRate: 0,
    });
  });

  test("rejects missing and invalid values", () => {
    expect(() => getShippingConfig({})).toThrow(
      "SIMULATED_SHIPPING_FEE is not set.",
    );
    expect(() =>
      getShippingConfig({ SIMULATED_SHIPPING_FEE: "-1" }),
    ).toThrow("non-negative whole-rupiah integer");
    expect(() =>
      getShippingConfig({ SIMULATED_SHIPPING_FEE: "1.5" }),
    ).toThrow("non-negative whole-rupiah integer");
    expect(() =>
      getShippingConfig({
        SIMULATED_SHIPPING_FEE: String(MAX_ORDER_AMOUNT + 1),
      }),
    ).toThrow(`must be at most ${MAX_ORDER_AMOUNT}`);
  });
});

describe("isAllowedAdminOrderStatusTransition", () => {
  test("allows only admin fulfillment transitions", () => {
    expect(
      isAllowedAdminOrderStatusTransition("processing", "shipped"),
    ).toBe(true);
    expect(isAllowedAdminOrderStatusTransition("shipped", "delivered")).toBe(
      true,
    );
    expect(getAllowedAdminOrderStatusTransition("processing")).toBe("shipped");
    expect(getAllowedAdminOrderStatusTransition("shipped")).toBe("delivered");
    expect(getAllowedAdminOrderStatusTransition("pending")).toBeNull();
    expect(getAllowedAdminOrderStatusTransition("delivered")).toBeNull();
    expect(getAllowedAdminOrderStatusTransition("cancelled")).toBeNull();
  });

  test("rejects payment-driven, reverse, terminal, and no-op transitions", () => {
    const statuses: OrderStatus[] = [
      "pending",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    for (const from of statuses) {
      for (const to of statuses) {
        const expected =
          (from === "processing" && to === "shipped") ||
          (from === "shipped" && to === "delivered");

        expect(isAllowedAdminOrderStatusTransition(from, to)).toBe(expected);
      }
    }
  });
});
