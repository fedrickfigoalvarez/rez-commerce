import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { apiCollectionRequest, apiRequest } from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import type { CategoryDto } from "@/lib/categories/service";
import type {
  ProductDetailDto,
  ProductSummaryDto,
} from "@/lib/products/service";
import { PRODUCT_REVIEWS_PAGE_SIZE } from "@/lib/reviews/display";
import type { PublicReviewDto } from "@/lib/reviews/service";
import {
  buildStorefrontApiUrl,
  resolveStorefrontApiBaseUrl,
} from "@/lib/storefront/api-url";
import type { CatalogQueryState } from "@/lib/storefront/catalog-params";

export const HOMEPAGE_CATEGORY_LIMIT = 6;
export const HOMEPAGE_FEATURED_PRODUCT_LIMIT = 4;
export const HOMEPAGE_LATEST_PRODUCT_LIMIT = 8;
export const HOMEPAGE_BEST_SELLING_PRODUCT_LIMIT = 4;
export const CATALOG_CATEGORY_LIMIT = 100;

export type CatalogProductList = {
  items: ProductSummaryDto[];
  pagination: PaginationMeta;
};

export type StorefrontProductReviewList = {
  items: PublicReviewDto[];
  pagination: PaginationMeta;
};

async function getStorefrontApiBaseUrl(): Promise<string> {
  const requestHeaders = await headers();

  return resolveStorefrontApiBaseUrl({
    appUrl: process.env.APP_URL,
    nodeEnv: process.env.NODE_ENV,
    requestHeaders,
  });
}

async function fetchStorefrontCollection<T>(
  path: string,
  query: Record<string, string>,
): Promise<T[]> {
  const baseUrl = await getStorefrontApiBaseUrl();
  const url = buildStorefrontApiUrl(baseUrl, path, query);
  const result = await apiCollectionRequest<T>(url);

  return result.data;
}

export const getHomepageCategories = cache(
  async (): Promise<CategoryDto[]> =>
    fetchStorefrontCollection<CategoryDto>("/api/v1/categories", {
      limit: String(HOMEPAGE_CATEGORY_LIMIT),
    }),
);

// Featured picks are derived from the highest-priced active products until the
// catalog exposes a dedicated featured flag.
export const getHomepageFeaturedProducts = cache(
  async (): Promise<ProductSummaryDto[]> =>
    fetchStorefrontCollection<ProductSummaryDto>("/api/v1/products", {
      sortBy: "basePrice",
      order: "desc",
      limit: String(HOMEPAGE_FEATURED_PRODUCT_LIMIT),
    }),
);

export const getHomepageLatestProducts = cache(
  async (): Promise<ProductSummaryDto[]> =>
    fetchStorefrontCollection<ProductSummaryDto>("/api/v1/products", {
      sortBy: "createdAt",
      order: "desc",
      limit: String(HOMEPAGE_LATEST_PRODUCT_LIMIT),
    }),
);

export const getHomepageBestSellingProducts = cache(
  async (): Promise<ProductSummaryDto[]> =>
    fetchStorefrontCollection<ProductSummaryDto>(
      "/api/v1/products/best-selling",
      {
        limit: String(HOMEPAGE_BEST_SELLING_PRODUCT_LIMIT),
      },
    ),
);

export async function getCatalogCategories(): Promise<CategoryDto[]> {
  return fetchStorefrontCollection<CategoryDto>("/api/v1/categories", {
    limit: String(CATALOG_CATEGORY_LIMIT),
  });
}

export async function getCatalogProducts(
  query: CatalogQueryState,
): Promise<CatalogProductList> {
  const queryParams: Record<string, string> = {};

  if (query.q) {
    queryParams.q = query.q;
  }

  if (query.category) {
    queryParams.category = query.category;
  }

  if (query.minPrice !== undefined) {
    queryParams.minPrice = String(query.minPrice);
  }

  if (query.maxPrice !== undefined) {
    queryParams.maxPrice = String(query.maxPrice);
  }

  if (query.size) {
    queryParams.size = query.size;
  }

  if (query.color) {
    queryParams.color = query.color;
  }

  queryParams.sortBy = query.sortBy;
  queryParams.order = query.order;
  queryParams.page = String(query.page);
  queryParams.limit = String(query.limit);

  const baseUrl = await getStorefrontApiBaseUrl();
  const url = buildStorefrontApiUrl(
    baseUrl,
    "/api/v1/products",
    queryParams,
  );
  const result = await apiCollectionRequest<ProductSummaryDto>(url);

  return { items: result.data, pagination: result.pagination };
}

export async function getStorefrontProductDetail(
  identifier: string,
): Promise<ProductDetailDto> {
  const baseUrl = await getStorefrontApiBaseUrl();
  const url = buildStorefrontApiUrl(
    baseUrl,
    `/api/v1/products/${encodeURIComponent(identifier)}`,
  );

  return apiRequest<ProductDetailDto>(url);
}

export async function getStorefrontProductReviews(
  identifier: string,
  query: { page?: number; limit?: number } = {},
): Promise<StorefrontProductReviewList> {
  const baseUrl = await getStorefrontApiBaseUrl();
  const queryParams: Record<string, string> = {
    limit: String(query.limit ?? PRODUCT_REVIEWS_PAGE_SIZE),
  };

  if (query.page !== undefined) {
    queryParams.page = String(query.page);
  }

  const url = buildStorefrontApiUrl(
    baseUrl,
    `/api/v1/products/${encodeURIComponent(identifier)}/reviews`,
    queryParams,
  );
  const result = await apiCollectionRequest<PublicReviewDto>(url);

  return { items: result.data, pagination: result.pagination };
}
