import { describe, expect, test } from "bun:test";
import {
  getCartCountDisplay,
  getCartCountLabel,
  notifyCartUpdated,
  subscribeToCartUpdates,
} from "@/lib/storefront/cart-count";

describe("getCartCountDisplay", () => {
  test("shows the exact count up to 99", () => {
    expect(getCartCountDisplay(1)).toBe("1");
    expect(getCartCountDisplay(99)).toBe("99");
  });

  test("caps larger counts at 99+", () => {
    expect(getCartCountDisplay(100)).toBe("99+");
    expect(getCartCountDisplay(250)).toBe("99+");
  });

  test("never displays a negative count", () => {
    expect(getCartCountDisplay(-3)).toBe("0");
  });
});

describe("getCartCountLabel", () => {
  test("uses a plain label for an empty cart", () => {
    expect(getCartCountLabel(0)).toBe("Shopping cart");
  });

  test("includes singular and plural item counts", () => {
    expect(getCartCountLabel(1)).toBe("Shopping cart, 1 item");
    expect(getCartCountLabel(3)).toBe("Shopping cart, 3 items");
  });
});

describe("cart update events", () => {
  test("notify is a no-op outside the browser", () => {
    expect(() => notifyCartUpdated()).not.toThrow();
  });

  test("subscribing outside the browser returns a cleanup function", () => {
    const unsubscribe = subscribeToCartUpdates(() => {});

    expect(() => unsubscribe()).not.toThrow();
  });
});
