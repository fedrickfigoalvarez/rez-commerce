import { describe, expect, test } from "bun:test";
import {
  MAX_PRODUCT_PRICE,
  MAX_PRODUCT_SEARCH_LENGTH,
  MAX_VARIANT_FILTER_LENGTH,
} from "@/lib/products/schemas";
import {
  buildCatalogHref,
  CATALOG_ALL_CATEGORIES,
  countActiveCatalogFilters,
  getBlankCatalogFilterFormValues,
  getCatalogFilterFormValues,
  getCatalogSortParams,
  getCatalogSortValue,
  parseCatalogFilterForm,
} from "@/lib/storefront/catalog-params";
import { parseCatalogSearchParams } from "@/lib/storefront/catalog-query";

describe("parseCatalogSearchParams", () => {
  test("returns catalog defaults when no parameters are present", () => {
    expect(parseCatalogSearchParams({})).toEqual({
      success: true,
      query: {
        page: 1,
        limit: 20,
        sortBy: "createdAt",
        order: "desc",
      },
    });
  });

  test("parses supported filters, sorting, and pagination", () => {
    expect(
      parseCatalogSearchParams({
        q: "  linen  ",
        category: " tops ",
        minPrice: "1000",
        maxPrice: "2000",
        size: " M ",
        color: " Black ",
        sortBy: "basePrice",
        order: "asc",
        page: "2",
        limit: "12",
        ignored: "value",
      }),
    ).toEqual({
      success: true,
      query: {
        q: "linen",
        category: "tops",
        minPrice: 1000,
        maxPrice: 2000,
        size: "M",
        color: "Black",
        sortBy: "basePrice",
        order: "asc",
        page: 2,
        limit: 12,
      },
    });
  });

  test("ignores blank parameters and uses the last repeated value", () => {
    expect(
      parseCatalogSearchParams({
        q: ["first", " second "],
        category: "   ",
        page: "",
        sortBy: "",
        order: ["asc", "desc"],
      }),
    ).toEqual({
      success: true,
      query: {
        q: "second",
        page: 1,
        limit: 20,
        sortBy: "createdAt",
        order: "desc",
      },
    });
  });

  test("rejects an invalid price range", () => {
    const result = parseCatalogSearchParams({
      minPrice: "2000",
      maxPrice: "1000",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.details[0]?.field).toBe("minPrice");
    }
  });

  test("rejects invalid filter values", () => {
    const result = parseCatalogSearchParams({
      minPrice: "-1",
      sortBy: "unknown",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.details.map((detail) => detail.field)).toEqual([
        "minPrice",
        "sortBy",
      ]);
    }
  });

  test("rejects valid API sort options that the catalog UI does not offer", () => {
    const byName = parseCatalogSearchParams({
      sortBy: "name",
      order: "asc",
    });
    const oldestFirst = parseCatalogSearchParams({
      sortBy: "createdAt",
      order: "asc",
    });

    expect(byName).toEqual({
      success: false,
      details: [
        {
          field: "sortBy",
          message: "This catalog sort option is not supported.",
        },
      ],
    });
    expect(oldestFirst.success).toBe(false);
  });
});

describe("catalog sort helpers", () => {
  test("maps API sort parameters to select values", () => {
    expect(getCatalogSortValue("createdAt", "desc")).toBe("newest");
    expect(getCatalogSortValue("basePrice", "asc")).toBe("price-asc");
    expect(getCatalogSortValue("basePrice", "desc")).toBe("price-desc");
    expect(getCatalogSortValue("name", "asc")).toBe("newest");
  });

  test("maps select values to API sort parameters", () => {
    expect(getCatalogSortParams("newest")).toEqual({
      sortBy: "createdAt",
      order: "desc",
    });
    expect(getCatalogSortParams("price-asc")).toEqual({
      sortBy: "basePrice",
      order: "asc",
    });
    expect(getCatalogSortParams("price-desc")).toEqual({
      sortBy: "basePrice",
      order: "desc",
    });
  });
});

describe("buildCatalogHref", () => {
  test("returns the base catalog path when all values are defaults", () => {
    expect(buildCatalogHref()).toBe("/products");
    expect(
      buildCatalogHref({
        sortBy: "createdAt",
        order: "desc",
        page: 1,
        limit: 20,
      }),
    ).toBe("/products");
  });

  test("serializes every active filter, sort, pagination, and limit", () => {
    expect(
      buildCatalogHref({
        q: "linen shirt",
        category: "tops",
        minPrice: 1000,
        maxPrice: 2000,
        size: "M",
        color: "Black",
        sortBy: "basePrice",
        order: "asc",
        page: 2,
        limit: 12,
      }),
    ).toBe(
      "/products?q=linen+shirt&category=tops&minPrice=1000&maxPrice=2000&size=M&color=Black&sortBy=basePrice&order=asc&page=2&limit=12",
    );
  });

  test("omits empty text filters and preserves non-default sorting", () => {
    expect(
      buildCatalogHref({
        q: "   ",
        category: "",
        size: " ",
        color: "",
        sortBy: "basePrice",
        order: "desc",
        page: 1,
      }),
    ).toBe("/products?sortBy=basePrice&order=desc");
  });
});

describe("catalog filter form helpers", () => {
  test("counts active filters without counting sorting or pagination", () => {
    expect(
      countActiveCatalogFilters({
        q: "linen",
        category: "tops",
        minPrice: 0,
        maxPrice: 2000,
        size: "M",
        color: "Black",
        sortBy: "basePrice",
        order: "asc",
        page: 3,
        limit: 12,
      }),
    ).toBe(6);
    expect(
      countActiveCatalogFilters({
        q: " ",
        category: "",
        sortBy: "createdAt",
        order: "desc",
        page: 1,
        limit: 20,
      }),
    ).toBe(0);
  });

  test("builds form values from the parsed query and blank values", () => {
    expect(
      getCatalogFilterFormValues({
        q: "linen",
        category: "tops",
        minPrice: 1000,
        maxPrice: 5000,
        size: "M",
        color: "Black",
        sortBy: "basePrice",
        order: "asc",
        page: 2,
        limit: 12,
      }),
    ).toEqual({
      q: "linen",
      category: "tops",
      minPrice: "1000",
      maxPrice: "5000",
      size: "M",
      color: "Black",
      sort: "price-asc",
    });
    expect(
      getCatalogFilterFormValues({
        sortBy: "createdAt",
        order: "desc",
        page: 1,
        limit: 20,
      }),
    ).toEqual({
      q: "",
      category: CATALOG_ALL_CATEGORIES,
      minPrice: "",
      maxPrice: "",
      size: "",
      color: "",
      sort: "newest",
    });
    expect(getBlankCatalogFilterFormValues("price-desc")).toEqual({
      q: "",
      category: CATALOG_ALL_CATEGORIES,
      minPrice: "",
      maxPrice: "",
      size: "",
      color: "",
      sort: "price-desc",
    });
  });

  test("parses a valid filter form into query input", () => {
    expect(
      parseCatalogFilterForm({
        q: "  linen shirt ",
        category: "tops",
        minPrice: " 1000 ",
        maxPrice: "5000",
        size: " M ",
        color: " Black ",
        sort: "price-asc",
      }),
    ).toEqual({
      success: true,
      filters: {
        q: "linen shirt",
        category: "tops",
        minPrice: 1000,
        maxPrice: 5000,
        size: "M",
        color: "Black",
        sortBy: "basePrice",
        order: "asc",
      },
    });
  });

  test("omits blank values and the all-categories sentinel", () => {
    expect(
      parseCatalogFilterForm({
        q: " ",
        category: CATALOG_ALL_CATEGORIES,
        minPrice: "",
        maxPrice: " ",
        size: "",
        color: " ",
        sort: "price-desc",
      }),
    ).toEqual({
      success: true,
      filters: {
        sortBy: "basePrice",
        order: "desc",
      },
    });
  });

  test("rejects invalid or inverted price ranges", () => {
    const invalidMin = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      minPrice: "12.5",
    });
    const invalidMax = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      maxPrice: "-5",
    });
    const tooLargeMin = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      minPrice: String(MAX_PRODUCT_PRICE + 1),
    });
    const inverted = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      minPrice: "5000",
      maxPrice: "1000",
    });

    expect(invalidMin).toMatchObject({
      success: false,
      field: "minPrice",
    });
    expect(invalidMax).toMatchObject({
      success: false,
      field: "maxPrice",
    });
    expect(tooLargeMin).toMatchObject({
      success: false,
      field: "minPrice",
    });
    expect(inverted).toMatchObject({
      success: false,
      field: "minPrice",
    });
  });

  test("rejects text filters that exceed API length limits", () => {
    const longSearch = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      q: "a".repeat(MAX_PRODUCT_SEARCH_LENGTH + 1),
    });
    const longSize = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      size: "a".repeat(MAX_VARIANT_FILTER_LENGTH + 1),
    });
    const longColor = parseCatalogFilterForm({
      ...getBlankCatalogFilterFormValues(),
      color: "a".repeat(MAX_VARIANT_FILTER_LENGTH + 1),
    });

    expect(longSearch).toMatchObject({ success: false, field: "q" });
    expect(longSize).toMatchObject({ success: false, field: "size" });
    expect(longColor).toMatchObject({ success: false, field: "color" });
  });
});
