import { z } from "zod";
import { MAX_PRODUCT_PRICE } from "@/lib/products/schemas";

const variantSkuSchema = z
  .string()
  .trim()
  .min(1, "SKU is required.")
  .max(100, "SKU must be 100 characters or fewer.");

const variantAttributeSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(50, `${label} must be 50 characters or fewer.`);

const colorCodeSchema = z
  .string()
  .trim()
  .regex(
    /^#[0-9a-fA-F]{6}$/,
    "Color code must be a 6-digit hex value, for example #D8C3A5.",
  );

const priceAdjustmentSchema = z
  .number()
  .int("Price adjustment must be an integer.")
  .min(0, "Price adjustment must be non-negative.")
  .max(
    MAX_PRODUCT_PRICE,
    `Price adjustment must be at most ${MAX_PRODUCT_PRICE}.`,
  );

const stockQuantitySchema = z
  .number()
  .int("Stock must be an integer.")
  .min(0, "Stock must be non-negative.")
  .max(MAX_PRODUCT_PRICE, `Stock must be at most ${MAX_PRODUCT_PRICE}.`);

export const createVariantSchema = z.object({
  sku: variantSkuSchema,
  size: variantAttributeSchema("Size"),
  colorName: variantAttributeSchema("Color name"),
  colorCode: colorCodeSchema.nullable().optional(),
  priceAdjustment: priceAdjustmentSchema.default(0),
  stockQuantity: stockQuantitySchema.default(0),
  isActive: z.boolean().default(true),
});

export const updateVariantSchema = z
  .object({
    sku: variantSkuSchema.optional(),
    size: variantAttributeSchema("Size").optional(),
    colorName: variantAttributeSchema("Color name").optional(),
    colorCode: colorCodeSchema.nullable().optional(),
    priceAdjustment: priceAdjustmentSchema.optional(),
    stockQuantity: stockQuantitySchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one field must be provided.",
  });

export type CreateVariantInput = z.infer<typeof createVariantSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
