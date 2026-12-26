import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { apiCollectionRequest } from "@/lib/api/client";
import type { CategoryDto } from "@/lib/categories/service";
import type { ProductSummaryDto } from "@/lib/products/service";
import {
  buildStorefrontApiUrl,
  resolveStorefrontApiBaseUrl,
} from "@/lib/storefront/api-url";

export const HOMEPAGE_CATEGORY_LIMIT = 6;
export const HOMEPAGE_FEATURED_PRODUCT_LIMIT = 4;
export const HOMEPAGE_LATEST_PRODUCT_LIMIT = 8;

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
