import { describe, expect, test } from "bun:test";
import {
  buildStorefrontApiUrl,
  resolveStorefrontApiBaseUrl,
} from "@/lib/storefront/api-url";
import {
  getCategoryHref,
  getProductDetailHref,
} from "@/lib/storefront/links";

function headerReader(values: Record<string, string>) {
  const headers = new Headers(values);

  return {
    get: (name: string) => headers.get(name),
  };
}

describe("resolveStorefrontApiBaseUrl", () => {
  test("prefers the configured APP_URL origin", () => {
    expect(
      resolveStorefrontApiBaseUrl({
        appUrl: "https://shop.example.com/nested/path",
        nodeEnv: "development",
        requestHeaders: headerReader({ host: "localhost:3000" }),
      }),
    ).toBe("https://shop.example.com");
  });

  test("uses forwarded host and protocol when APP_URL is absent", () => {
    expect(
      resolveStorefrontApiBaseUrl({
        appUrl: "   ",
        nodeEnv: "development",
        requestHeaders: headerReader({
          host: "internal:3000",
          "x-forwarded-host": "shop.example.com, proxy.internal",
          "x-forwarded-proto": "https, http",
        }),
      }),
    ).toBe("https://shop.example.com");
  });

  test("falls back to the host header with a development protocol", () => {
    expect(
      resolveStorefrontApiBaseUrl({
        appUrl: undefined,
        nodeEnv: "development",
        requestHeaders: headerReader({ host: "localhost:3000" }),
      }),
    ).toBe("http://localhost:3000");
  });

  test("defaults to https in production without a forwarded protocol", () => {
    expect(
      resolveStorefrontApiBaseUrl({
        appUrl: null,
        nodeEnv: "production",
        requestHeaders: headerReader({ host: "shop.example.com" }),
      }),
    ).toBe("https://shop.example.com");
  });

  test("uses http for loopback hosts in production", () => {
    expect(
      resolveStorefrontApiBaseUrl({
        appUrl: null,
        nodeEnv: "production",
        requestHeaders: headerReader({ host: "localhost:3002" }),
      }),
    ).toBe("http://localhost:3002");
    expect(
      resolveStorefrontApiBaseUrl({
        appUrl: null,
        nodeEnv: "production",
        requestHeaders: headerReader({ host: "[::1]:3002" }),
      }),
    ).toBe("http://[::1]:3002");
  });

  test("rejects requests without a resolvable host", () => {
    expect(() =>
      resolveStorefrontApiBaseUrl({
        appUrl: null,
        nodeEnv: "development",
        requestHeaders: headerReader({}),
      }),
    ).toThrow("Storefront API base URL could not be resolved.");
  });

  test("rejects a non-http APP_URL", () => {
    expect(() =>
      resolveStorefrontApiBaseUrl({
        appUrl: "ftp://shop.example.com",
        nodeEnv: "production",
        requestHeaders: headerReader({ host: "shop.example.com" }),
      }),
    ).toThrow("APP_URL must use http or https.");
  });
});

describe("buildStorefrontApiUrl", () => {
  test("normalizes the base and appends query parameters", () => {
    expect(
      buildStorefrontApiUrl(
        "https://shop.example.com/",
        "api/v1/products",
        {
          sortBy: "createdAt",
          order: "desc",
          limit: "8",
        },
      ),
    ).toBe(
      "https://shop.example.com/api/v1/products?sortBy=createdAt&order=desc&limit=8",
    );
  });
});

describe("storefront links", () => {
  test("builds product detail links from product slugs", () => {
    expect(getProductDetailHref("linen-shirt")).toBe(
      "/products/linen-shirt",
    );
    expect(getProductDetailHref("linen/tee")).toBe(
      "/products/linen%2Ftee",
    );
  });

  test("builds category-filtered catalog links from category slugs", () => {
    expect(getCategoryHref("tops")).toBe("/products?category=tops");
    expect(getCategoryHref("outer wear")).toBe(
      "/products?category=outer%20wear",
    );
  });
});
