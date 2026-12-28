import { describe, expect, test } from "bun:test";
import {
  getAdminDashboardHref,
  getSafeCallbackUrl,
  getSignInCallbackUrl,
  resolvePostSignInDestination,
} from "@/lib/auth/navigation";

describe("getSafeCallbackUrl", () => {
  test("accepts internal paths with query and hash", () => {
    expect(getSafeCallbackUrl("/cart")).toBe("/cart");
    expect(getSafeCallbackUrl("/account/orders?filter=active#latest")).toBe(
      "/account/orders?filter=active#latest",
    );
    expect(getSafeCallbackUrl("  /products/linen-shirt  ")).toBe(
      "/products/linen-shirt",
    );
  });

  test("rejects external and protocol-relative URLs", () => {
    expect(getSafeCallbackUrl("https://evil.example/cart")).toBeNull();
    expect(getSafeCallbackUrl("//evil.example/cart")).toBeNull();
    expect(getSafeCallbackUrl("/\\evil.example")).toBeNull();
    expect(getSafeCallbackUrl("/..//evil.example")).toBeNull();
    expect(getSafeCallbackUrl("javascript:alert(1)")).toBeNull();
  });

  test("rejects empty values, control characters, and auth routes", () => {
    expect(getSafeCallbackUrl(null)).toBeNull();
    expect(getSafeCallbackUrl(undefined)).toBeNull();
    expect(getSafeCallbackUrl("")).toBeNull();
    expect(getSafeCallbackUrl("/cart\u0000")).toBeNull();
    expect(getSafeCallbackUrl("/sign-in")).toBeNull();
    expect(getSafeCallbackUrl("/sign-up?callbackURL=%2Fcart")).toBeNull();
  });
});

describe("getSignInCallbackUrl", () => {
  test("reads callbackURL and fallback callbackUrl aliases", () => {
    expect(getSignInCallbackUrl({ callbackURL: "/cart" })).toBe("/cart");
    expect(getSignInCallbackUrl({ callbackUrl: "/account" })).toBe("/account");
  });

  test("prefers callbackURL and uses the first repeated value", () => {
    expect(
      getSignInCallbackUrl({
        callbackURL: ["/cart", "/account"],
        callbackUrl: "/products",
      }),
    ).toBe("/cart");
  });

  test("returns null for an invalid value", () => {
    expect(
      getSignInCallbackUrl({ callbackURL: "https://evil.example/cart" }),
    ).toBeNull();
  });
});

describe("resolvePostSignInDestination", () => {
  test("sends admins to /admin by default and customers to /", () => {
    expect(resolvePostSignInDestination("admin")).toBe("/admin");
    expect(resolvePostSignInDestination("customer")).toBe("/");
  });

  test("follows a valid callbackUrl for both roles", () => {
    expect(resolvePostSignInDestination("admin", "/cart")).toBe("/cart");
    expect(resolvePostSignInDestination("customer", "/cart")).toBe("/cart");
  });

  test("falls back to the role default for an invalid callbackUrl", () => {
    expect(resolvePostSignInDestination("admin", "//evil.example")).toBe(
      "/admin",
    );
    expect(resolvePostSignInDestination("customer", "https://evil.example")).toBe(
      "/",
    );
  });
});

describe("getAdminDashboardHref", () => {
  test("returns the dashboard link only for admins", () => {
    expect(getAdminDashboardHref("admin")).toBe("/admin");
    expect(getAdminDashboardHref("customer")).toBeNull();
  });
});
