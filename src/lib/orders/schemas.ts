import { z } from "zod";
import { paginationQuerySchema } from "@/lib/api/schemas";

const addressIdSchema = z
  .string()
  .trim()
  .min(1, "Shipping address is required.")
  .max(100, "Address id must be 100 characters or fewer.");

export const checkoutSchema = z.object({
  addressId: addressIdSchema,
});

export const orderStatusSchema = z.enum([
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);

export const paymentStatusSchema = z.enum([
  "pending",
  "paid",
  "failed",
  "refunded",
]);

const adminOrderSearchSchema = z
  .string()
  .trim()
  .max(100, "Search query must be 100 characters or fewer.");

export const adminOrderListQuerySchema = paginationQuerySchema.extend({
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  q: adminOrderSearchSchema.optional(),
});

export const updateAdminOrderStatusSchema = z.object({
  status: orderStatusSchema,
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type AdminOrderListQuery = z.infer<typeof adminOrderListQuerySchema>;
export type UpdateAdminOrderStatusInput = z.infer<
  typeof updateAdminOrderStatusSchema
>;
