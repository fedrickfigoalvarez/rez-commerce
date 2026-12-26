import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import { ApiClientError } from "@/lib/api/client";

mock.module("server-only", () => ({}));
mock.module("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3000" }),
}));

const originalFetch = globalThis.fetch;
const originalAppUrl = process.env.APP_URL;
let requestedUrls: string[] = [];
let responseStatus = 200;
let responseBody: unknown;

function createCollectionResponse(data: unknown[]) {
  return {
    success: true,
    data,
    meta: {
      pagination: {
        page: 1,
        limit: 20,
        total: data.length,
        totalPages: data.length > 0 ? 1 : 0,
      },
    },
  };
}

const {
  getHomepageCategories,
  getHomepageFeaturedProducts,
  getHomepageLatestProducts,
} = await import("@/lib/storefront/catalog");

beforeEach(() => {
  delete process.env.APP_URL;
  requestedUrls = [];
  responseStatus = 200;
  responseBody = createCollectionResponse([]);

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrls.push(String(input));

    return new Response(JSON.stringify(responseBody), {
      status: responseStatus,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;

  if (originalAppUrl === undefined) {
    delete process.env.APP_URL;
  } else {
    process.env.APP_URL = originalAppUrl;
  }
});

describe("homepage catalog requests", () => {
  test("loads categories from the public categories endpoint", async () => {
    const categories = [
      {
        id: "category-1",
        name: "Tops",
        slug: "tops",
        description: "Everyday tops.",
        isActive: true,
        createdAt: "2026-12-21T10:00:00.000Z",
        updatedAt: "2026-12-21T11:00:00.000Z",
      },
    ];
    responseBody = createCollectionResponse(categories);

    await expect(getHomepageCategories()).resolves.toEqual(categories);
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/categories?limit=6",
    ]);
  });

  test("loads latest products from the public products endpoint", async () => {
    await expect(getHomepageLatestProducts()).resolves.toEqual([]);
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/products?sortBy=createdAt&order=desc&limit=8",
    ]);
  });

  test("loads featured products from the public products endpoint", async () => {
    await expect(getHomepageFeaturedProducts()).resolves.toEqual([]);
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/products?sortBy=basePrice&order=desc&limit=4",
    ]);
  });

  test("propagates API errors so homepage sections can show recovery UI", async () => {
    responseStatus = 500;
    responseBody = {
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Unexpected failure." },
    };

    await expect(getHomepageLatestProducts()).rejects.toBeInstanceOf(
      ApiClientError,
    );
  });
});
