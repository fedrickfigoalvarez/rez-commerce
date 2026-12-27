import { productListQuerySchema } from "@/lib/products/schemas";
import {
  isSupportedCatalogSort,
  type CatalogQueryState,
} from "@/lib/storefront/catalog-params";

export type CatalogSearchParams = Record<
  string,
  string | string[] | undefined
>;

export type CatalogQueryParseResult =
  | { success: true; query: CatalogQueryState }
  | {
      success: false;
      details: Array<{ field: string; message: string }>;
    };

const catalogQueryKeys = [
  "page",
  "limit",
  "q",
  "category",
  "minPrice",
  "maxPrice",
  "size",
  "color",
  "sortBy",
  "order",
] as const;

function readStringParam(
  params: CatalogSearchParams,
  key: string,
): string | undefined {
  const rawValue = params[key];
  const candidate = Array.isArray(rawValue)
    ? rawValue[rawValue.length - 1]
    : rawValue;

  if (typeof candidate !== "string") {
    return undefined;
  }

  const trimmed = candidate.trim();

  return trimmed ? trimmed : undefined;
}

export function parseCatalogSearchParams(
  params: CatalogSearchParams,
): CatalogQueryParseResult {
  const rawQuery: Record<string, string> = {};

  for (const key of catalogQueryKeys) {
    const value = readStringParam(params, key);

    if (value !== undefined) {
      rawQuery[key] = value;
    }
  }

  const result = productListQuerySchema.safeParse(rawQuery);

  if (!result.success) {
    return {
      success: false,
      details: result.error.issues.map((issue) => ({
        field: issue.path.map((segment) => String(segment)).join("."),
        message: issue.message,
      })),
    };
  }

  if (!isSupportedCatalogSort(result.data.sortBy, result.data.order)) {
    return {
      success: false,
      details: [
        {
          field: "sortBy",
          message: "This catalog sort option is not supported.",
        },
      ],
    };
  }

  return { success: true, query: result.data };
}
