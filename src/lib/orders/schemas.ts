import { z } from "zod";

const addressIdSchema = z
  .string()
  .trim()
  .min(1, "Shipping address is required.")
  .max(100, "Address id must be 100 characters or fewer.");

export const checkoutSchema = z.object({
  addressId: addressIdSchema,
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
