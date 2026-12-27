import { parseNonNegativeInteger } from "@/lib/form";
import {
  MAX_PRODUCT_PRICE,
  MAX_PRODUCT_SEARCH_LENGTH,
  MAX_VARIANT_FILTER_LENGTH,
} from "@/lib/products/schemas";

export const CATALOG_DEFAULT_LIMIT = 20;
export const CATALOG_ALL_CATEGORIES = "all";

export type CatalogFilterErrorField =
  | "q"
  | "minPrice"
  | "maxPrice"
  | "size"
  | "color";

export type CatalogSortBy = "createdAt" | "basePrice" | "name";
export type CatalogSortOrder = "asc" | "desc";
export type CatalogSortValue = "newest" | "price-asc" | "price-desc";

export const catalogSortOptions = [
  {
    value: "newest",
    label: "Newest",
    sortBy: "createdAt",
    order: "desc",
  },
  {
    value: "price-asc",
    label: "Price: low to high",
    sortBy: "basePrice",
    order: "asc",
  },
  {
    value: "price-desc",
    label: "Price: high to low",
    sortBy: "basePrice",
    order: "desc",
  },
] as const satisfies ReadonlyArray<{
  value: CatalogSortValue;
  label: string;
  sortBy: CatalogSortBy;
  order: CatalogSortOrder;
}>;

export type CatalogQueryState = {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  color?: string;
  sortBy: CatalogSortBy;
  order: CatalogSortOrder;
  page: number;
  limit: number;
};

export type CatalogHrefInput = Partial<CatalogQueryState>;

export type CatalogFilterFormValues = {
  q: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  size: string;
  color: string;
  sort: CatalogSortValue;
};

export type CatalogFilterFormResult =
  | {
      success: true;
      filters: CatalogHrefInput & {
        sortBy: CatalogSortBy;
        order: CatalogSortOrder;
      };
    }
  | {
      success: false;
      message: string;
      field?: CatalogFilterErrorField;
    };

export function getCatalogSortValue(
  sortBy: CatalogSortBy,
  order: CatalogSortOrder,
): CatalogSortValue {
  const match = catalogSortOptions.find(
    (option) => option.sortBy === sortBy && option.order === order,
  );

  return match?.value ?? "newest";
}

export function getCatalogSortParams(value: CatalogSortValue): {
  sortBy: CatalogSortBy;
  order: CatalogSortOrder;
} {
  const option =
    catalogSortOptions.find((candidate) => candidate.value === value) ??
    catalogSortOptions[0];

  return { sortBy: option.sortBy, order: option.order };
}

export function isSupportedCatalogSort(
  sortBy: CatalogSortBy,
  order: CatalogSortOrder,
): boolean {
  return catalogSortOptions.some(
    (option) => option.sortBy === sortBy && option.order === order,
  );
}

export function buildCatalogHref(input: CatalogHrefInput = {}): string {
  const search = new URLSearchParams();
  const appendText = (key: string, value: string | undefined): void => {
    const trimmed = value?.trim();

    if (trimmed) {
      search.set(key, trimmed);
    }
  };

  appendText("q", input.q);
  appendText("category", input.category);

  if (input.minPrice !== undefined) {
    search.set("minPrice", String(input.minPrice));
  }

  if (input.maxPrice !== undefined) {
    search.set("maxPrice", String(input.maxPrice));
  }

  appendText("size", input.size);
  appendText("color", input.color);

  const sortBy = input.sortBy ?? "createdAt";
  const order = input.order ?? "desc";

  if (sortBy !== "createdAt" || order !== "desc") {
    search.set("sortBy", sortBy);
    search.set("order", order);
  }

  const page = input.page ?? 1;

  if (page > 1) {
    search.set("page", String(page));
  }

  const limit = input.limit ?? CATALOG_DEFAULT_LIMIT;

  if (limit !== CATALOG_DEFAULT_LIMIT) {
    search.set("limit", String(limit));
  }

  const queryString = search.toString();

  return queryString ? `/products?${queryString}` : "/products";
}

export function countActiveCatalogFilters(query: CatalogHrefInput): number {
  let count = 0;

  if (query.q?.trim()) {
    count += 1;
  }

  if (query.category?.trim()) {
    count += 1;
  }

  if (query.minPrice !== undefined) {
    count += 1;
  }

  if (query.maxPrice !== undefined) {
    count += 1;
  }

  if (query.size?.trim()) {
    count += 1;
  }

  if (query.color?.trim()) {
    count += 1;
  }

  return count;
}

export function getBlankCatalogFilterFormValues(
  sort: CatalogSortValue = "newest",
): CatalogFilterFormValues {
  return {
    q: "",
    category: CATALOG_ALL_CATEGORIES,
    minPrice: "",
    maxPrice: "",
    size: "",
    color: "",
    sort,
  };
}

export function getCatalogFilterFormValues(
  query: CatalogQueryState,
): CatalogFilterFormValues {
  return {
    q: query.q ?? "",
    category: query.category ?? CATALOG_ALL_CATEGORIES,
    minPrice: query.minPrice !== undefined ? String(query.minPrice) : "",
    maxPrice: query.maxPrice !== undefined ? String(query.maxPrice) : "",
    size: query.size ?? "",
    color: query.color ?? "",
    sort: getCatalogSortValue(query.sortBy, query.order),
  };
}

function parseOptionalPrice(rawValue: string): number | undefined | null {
  const trimmed = rawValue.trim();

  if (!trimmed) {
    return undefined;
  }

  const parsed = parseNonNegativeInteger(trimmed);

  if (parsed === null || parsed > MAX_PRODUCT_PRICE) {
    return null;
  }

  return parsed;
}

export function parseCatalogFilterForm(
  values: CatalogFilterFormValues,
): CatalogFilterFormResult {
  const q = values.q.trim();
  const category = values.category.trim();
  const size = values.size.trim();
  const color = values.color.trim();

  if (q.length > MAX_PRODUCT_SEARCH_LENGTH) {
    return {
      success: false,
      field: "q",
      message: `Search must be ${MAX_PRODUCT_SEARCH_LENGTH} characters or fewer.`,
    };
  }

  if (size.length > MAX_VARIANT_FILTER_LENGTH) {
    return {
      success: false,
      field: "size",
      message: `Size must be ${MAX_VARIANT_FILTER_LENGTH} characters or fewer.`,
    };
  }

  if (color.length > MAX_VARIANT_FILTER_LENGTH) {
    return {
      success: false,
      field: "color",
      message: `Color must be ${MAX_VARIANT_FILTER_LENGTH} characters or fewer.`,
    };
  }

  const minPrice = parseOptionalPrice(values.minPrice);

  if (minPrice === null) {
    return {
      success: false,
      field: "minPrice",
      message: `Minimum price must be a whole number from 0 to ${MAX_PRODUCT_PRICE}.`,
    };
  }

  const maxPrice = parseOptionalPrice(values.maxPrice);

  if (maxPrice === null) {
    return {
      success: false,
      field: "maxPrice",
      message: `Maximum price must be a whole number from 0 to ${MAX_PRODUCT_PRICE}.`,
    };
  }

  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    minPrice > maxPrice
  ) {
    return {
      success: false,
      field: "minPrice",
      message: "Minimum price cannot be greater than maximum price.",
    };
  }

  const filters: CatalogHrefInput = {};

  if (q) {
    filters.q = q;
  }

  if (category && category !== CATALOG_ALL_CATEGORIES) {
    filters.category = category;
  }

  if (minPrice !== undefined) {
    filters.minPrice = minPrice;
  }

  if (maxPrice !== undefined) {
    filters.maxPrice = maxPrice;
  }

  if (size) {
    filters.size = size;
  }

  if (color) {
    filters.color = color;
  }

  const { sortBy, order } = getCatalogSortParams(values.sort);

  return {
    success: true,
    filters: { ...filters, sortBy, order },
  };
}
