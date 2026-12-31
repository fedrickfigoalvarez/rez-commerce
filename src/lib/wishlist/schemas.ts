import { z } from "zod";

const productIdSchema = z
  .string()
  .trim()
  .min(1, "Product is required.")
  .max(100, "Product id must be 100 characters or fewer.");

export const addWishlistItemSchema = z.object({
  productId: productIdSchema,
});

export type AddWishlistItemInput = z.infer<typeof addWishlistItemSchema>;
