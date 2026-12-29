import { z } from "zod";

export const midtransNotificationSchema = z.object({
  order_id: z.string().min(1).max(100),
  status_code: z.string().min(1).max(20),
  gross_amount: z.string().min(1).max(50),
  signature_key: z.string().min(1).max(256),
  transaction_status: z.string().min(1).max(50),
  transaction_id: z.string().max(100).nullable().optional(),
  fraud_status: z.string().max(50).nullable().optional(),
  payment_type: z.string().max(50).nullable().optional(),
});

export type MidtransNotificationInput = z.infer<
  typeof midtransNotificationSchema
>;
