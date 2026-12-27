import { z } from "zod";
import { paginationQuerySchema } from "@/lib/api/schemas";

export const MAX_PRODUCT_PRICE = 2_147_483_647;
export const MAX_PRODUCT_SEARCH_LENGTH = 100;
export const MAX_VARIANT_FILTER_LENGTH = 50;

const productNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(150, "Name must be 150 characters or fewer.");

const productSlugSchema = z
  .string()
  .trim()
  .min(1, "Slug is required.")
  .max(120, "Slug must be 120 characters or fewer.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must use lowercase letters, numbers, and single hyphens.",
  );

const productDescriptionSchema = z
  .string()
  .trim()
  .max(5000, "Description must be 5000 characters or fewer.");

const categoryIdSchema = z
  .string()
  .trim()
  .min(1, "Category is required.")
  .max(100, "Category id must be 100 characters or fewer.");

const basePriceSchema = z
  .number()
  .int("Base price must be an integer.")
  .min(0, "Base price must be non-negative.")
  .max(
    MAX_PRODUCT_PRICE,
    `Base price must be at most ${MAX_PRODUCT_PRICE}.`,
  );

export const productStatusSchema = z.enum(["draft", "active", "archived"]);

const searchQuerySchema = z
  .string()
  .trim()
  .max(
    MAX_PRODUCT_SEARCH_LENGTH,
    `Search query must be ${MAX_PRODUCT_SEARCH_LENGTH} characters or fewer.`,
  );

const filterSlugSchema = z
  .string()
  .trim()
  .min(1, "Category filter is required.")
  .max(120, "Category filter must be 120 characters or fewer.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Category filter must use lowercase letters, numbers, and single hyphens.",
  );

const variantFilterSchema = z
  .string()
  .trim()
  .min(1, "Filter value is required.")
  .max(
    MAX_VARIANT_FILTER_LENGTH,
    `Filter value must be ${MAX_VARIANT_FILTER_LENGTH} characters or fewer.`,
  );

function nonNegativeIntegerQueryParam(label: string) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, `${label} must be a non-negative integer.`)
    .transform((value) => Number(value))
    .pipe(
      z
        .number()
        .int()
        .min(0)
        .max(MAX_PRODUCT_PRICE, `${label} must be at most ${MAX_PRODUCT_PRICE}.`),
    );
}

const productListQueryFields = {
  q: searchQuerySchema.optional(),
  category: filterSlugSchema.optional(),
  minPrice: nonNegativeIntegerQueryParam("minPrice").optional(),
  maxPrice: nonNegativeIntegerQueryParam("maxPrice").optional(),
  size: variantFilterSchema.optional(),
  color: variantFilterSchema.optional(),
  sortBy: z.enum(["createdAt", "basePrice", "name"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
};

function hasValidPriceRange(query: {
  minPrice?: number;
  maxPrice?: number;
}): boolean {
  return (
    query.minPrice === undefined ||
    query.maxPrice === undefined ||
    query.minPrice <= query.maxPrice
  );
}

const priceRangeRefinement = {
  message: "minPrice must be less than or equal to maxPrice.",
  path: ["minPrice"],
};

export const productListQuerySchema = paginationQuerySchema
  .extend(productListQueryFields)
  .refine(hasValidPriceRange, priceRangeRefinement);

export const adminProductListQuerySchema = paginationQuerySchema
  .extend({
    q: searchQuerySchema.optional(),
    category: filterSlugSchema.optional(),
    status: productStatusSchema.optional(),
    sortBy: z.enum(["createdAt", "basePrice", "name"]).default("createdAt"),
    order: z.enum(["asc", "desc"]).default("desc"),
  });

export const createProductSchema = z.object({
  categoryId: categoryIdSchema,
  name: productNameSchema,
  slug: productSlugSchema,
  description: productDescriptionSchema.nullable().optional(),
  basePrice: basePriceSchema,
  status: productStatusSchema.default("draft"),
});

export const updateProductSchema = z
  .object({
    categoryId: categoryIdSchema.optional(),
    name: productNameSchema.optional(),
    slug: productSlugSchema.optional(),
    description: productDescriptionSchema.nullable().optional(),
    basePrice: basePriceSchema.optional(),
    status: productStatusSchema.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one field must be provided.",
  });

export const productIdentifierParamSchema = z.object({
  id: z.string().trim().min(1).max(150),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type AdminProductListQuery = z.infer<
  typeof adminProductListQuerySchema
>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
