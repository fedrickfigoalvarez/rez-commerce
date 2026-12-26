import { describe, expect, test } from "bun:test";
import {
  isStoreNavItemActive,
  storeNavigation,
} from "@/components/storefront/store-navigation";

describe("storefront navigation", () => {
  test("exposes the primary navigation items", () => {
    expect(storeNavigation.map((item) => item.label)).toEqual([
      "Shop",
      "Categories",
      "New Arrivals",
    ]);
  });

  test("marks the matching path and its children as active", () => {
    expect(isStoreNavItemActive("/products", "/products")).toBe(true);
    expect(isStoreNavItemActive("/products/linen-shirt", "/products")).toBe(
      true,
    );
  });

  test("does not mark query or hash links as active by path alone", () => {
    expect(
      isStoreNavItemActive(
        "/products",
        "/products?sortBy=createdAt&order=desc",
      ),
    ).toBe(false);
    expect(isStoreNavItemActive("/", "/#categories")).toBe(false);
  });

  test("does not mark unrelated paths as active", () => {
    expect(isStoreNavItemActive("/account", "/products")).toBe(false);
    expect(isStoreNavItemActive("/products-archive", "/products")).toBe(false);
  });
});
