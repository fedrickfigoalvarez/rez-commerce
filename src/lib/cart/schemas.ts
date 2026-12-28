import { z } from "zod";

export const MAX_CART_ITEM_QUANTITY = 2_147_483_647;

const variantIdSchema = z
  .string()
  .trim()
  .min(1, "Variant is required.")
  .max(100, "Variant id must be 100 characters or fewer.");

const quantitySchema = z
  .number()
  .int("Quantity must be an integer.")
  .min(1, "Quantity must be at least 1.")
  .max(
    MAX_CART_ITEM_QUANTITY,
    `Quantity must be at most ${MAX_CART_ITEM_QUANTITY}.`,
  );

export const addCartItemSchema = z.object({
  variantId: variantIdSchema,
  quantity: quantitySchema,
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;

export const updateCartItemSchema = z.object({ quantity: quantitySchema });

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
