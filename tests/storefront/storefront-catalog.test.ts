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
  getCatalogCategories,
  getCatalogProducts,
  getHomepageBestSellingProducts,
  getHomepageCategories,
  getHomepageFeaturedProducts,
  getHomepageLatestProducts,
  getStorefrontProductDetail,
  getStorefrontProductReviews,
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

  test("loads best-selling products from the public discovery endpoint", async () => {
    await expect(getHomepageBestSellingProducts()).resolves.toEqual([]);
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/products/best-selling?limit=4",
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

describe("catalog page requests", () => {
  test("loads active categories with the maximum page size", async () => {
    await expect(getCatalogCategories()).resolves.toEqual([]);
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/categories?limit=100",
    ]);
  });

  test("forwards every catalog query parameter to the public products endpoint", async () => {
    const products = [
      {
        id: "product-1",
        categoryId: "category-1",
        category: { id: "category-1", name: "Tops", slug: "tops" },
        name: "Linen Shirt",
        slug: "linen-shirt",
        description: null,
        basePrice: 249000,
        status: "active" as const,
        averageRating: null,
        reviewCount: 0,
        primaryImage: null,
        createdAt: "2026-12-21T10:00:00.000Z",
        updatedAt: "2026-12-21T11:00:00.000Z",
      },
    ];
    responseBody = {
      success: true,
      data: products,
      meta: {
        pagination: {
          page: 2,
          limit: 12,
          total: 30,
          totalPages: 3,
        },
      },
    };

    await expect(
      getCatalogProducts({
        q: "linen",
        category: "tops",
        minPrice: 100000,
        maxPrice: 500000,
        size: "M",
        color: "Black",
        sortBy: "basePrice",
        order: "asc",
        page: 2,
        limit: 12,
      }),
    ).resolves.toEqual({
      items: products,
      pagination: {
        page: 2,
        limit: 12,
        total: 30,
        totalPages: 3,
      },
    });
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/products?q=linen&category=tops&minPrice=100000&maxPrice=500000&size=M&color=Black&sortBy=basePrice&order=asc&page=2&limit=12",
    ]);
  });

  test("propagates catalog API errors for the storefront error state", async () => {
    responseStatus = 500;
    responseBody = {
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Unexpected failure." },
    };

    await expect(
      getCatalogProducts({
        sortBy: "createdAt",
        order: "desc",
        page: 1,
        limit: 20,
      }),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});

describe("product detail page requests", () => {
  test("loads a product detail by its URL-encoded identifier", async () => {
    const product = {
      id: "product-1",
      categoryId: "category-1",
      category: { id: "category-1", name: "Tops", slug: "tops" },
      name: "Linen Shirt",
      slug: "linen/shirt",
      description: "Relaxed linen shirt.",
      basePrice: 249000,
      status: "active" as const,
      averageRating: null,
      reviewCount: 0,
      primaryImage: null,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T11:00:00.000Z",
      variants: [],
      images: [],
    };
    responseBody = { success: true, data: product };

    await expect(getStorefrontProductDetail("linen/shirt")).resolves.toEqual(
      product,
    );
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/products/linen%2Fshirt",
    ]);
  });

  test("loads product reviews with pagination and the default page size", async () => {
    const reviews = [
      {
        id: "review-1",
        productId: "product-1",
        rating: 5,
        content: "Comfortable fabric and accurate sizing.",
        author: { id: "user-1", name: "Ayu Lestari" },
        createdAt: "2026-12-31T10:00:00.000Z",
        updatedAt: "2026-12-31T10:00:00.000Z",
      },
    ];
    responseBody = {
      success: true,
      data: reviews,
      meta: {
        pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
      },
    };

    await expect(
      getStorefrontProductReviews("linen/shirt", { page: 2 }),
    ).resolves.toEqual({
      items: reviews,
      pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
    });
    expect(requestedUrls).toEqual([
      "http://localhost:3000/api/v1/products/linen%2Fshirt/reviews?limit=5&page=2",
    ]);
  });

  test("propagates not-found responses so the page can show its 404 state", async () => {
    responseStatus = 404;
    responseBody = {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Product not found.",
      },
    };

    await expect(
      getStorefrontProductDetail("missing-product"),
    ).rejects.toMatchObject({
      name: "ApiClientError",
      code: "NOT_FOUND",
      status: 404,
    });
  });
});
