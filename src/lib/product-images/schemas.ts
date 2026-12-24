import { z } from "zod";
import {
  MAX_PRODUCT_IMAGE_SIZE_BYTES,
  PRODUCT_IMAGE_MIME_TYPES,
  isValidProductImageObjectKey,
} from "@/lib/product-images/object-key";

const productIdSchema = z
  .string()
  .trim()
  .min(1, "Product is required.")
  .max(100, "Product id must be 100 characters or fewer.");

const altTextSchema = z
  .string()
  .trim()
  .max(200, "Alt text must be 200 characters or fewer.");

const sortOrderSchema = z
  .number()
  .int("Sort order must be an integer.")
  .min(0, "Sort order must be non-negative.")
  .max(100_000, "Sort order must be at most 100000.");

export const presignProductImageUploadSchema = z.object({
  productId: productIdSchema,
  mimeType: z.enum(PRODUCT_IMAGE_MIME_TYPES, {
    message: "Unsupported image MIME type.",
  }),
  sizeBytes: z
    .number()
    .int("File size must be an integer.")
    .min(1, "File size must be greater than zero.")
    .max(
      MAX_PRODUCT_IMAGE_SIZE_BYTES,
      `File size must be at most ${MAX_PRODUCT_IMAGE_SIZE_BYTES} bytes.`,
    ),
});

export const confirmProductImageUploadSchema = z.object({
  productId: productIdSchema,
  objectKey: z
    .string()
    .trim()
    .refine(
      isValidProductImageObjectKey,
      "Object key must be a generated product image key.",
    ),
  altText: altTextSchema.nullable().optional(),
  sortOrder: sortOrderSchema.optional(),
  isPrimary: z.boolean().optional(),
});

export const updateProductImageSchema = z
  .object({
    altText: altTextSchema.nullable().optional(),
    sortOrder: sortOrderSchema.optional(),
    isPrimary: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one field must be provided.",
  });

export type PresignProductImageUploadInput = z.infer<
  typeof presignProductImageUploadSchema
>;
export type ConfirmProductImageUploadInput = z.infer<
  typeof confirmProductImageUploadSchema
>;
export type UpdateProductImageInput = z.infer<
  typeof updateProductImageSchema
>;
