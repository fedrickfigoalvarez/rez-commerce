import { describe, expect, test } from "bun:test";
import { midtransNotificationSchema } from "@/lib/payments/schemas";

const validNotification = {
  order_id: "payment-1",
  status_code: "200",
  gross_amount: "538000.00",
  signature_key: "a".repeat(128),
  transaction_status: "settlement",
};

describe("midtransNotificationSchema", () => {
  test("accepts snake_case fields and strips unknown fields", () => {
    const parsed = midtransNotificationSchema.parse({
      ...validNotification,
      transaction_id: "tx-1",
      fraud_status: "accept",
      payment_type: "gopay",
      future_field: "ignored",
    });

    expect(parsed).toEqual({
      ...validNotification,
      transaction_id: "tx-1",
      fraud_status: "accept",
      payment_type: "gopay",
    });
  });

  test("accepts nullable optional metadata fields", () => {
    const parsed = midtransNotificationSchema.parse({
      ...validNotification,
      transaction_id: null,
      fraud_status: null,
      payment_type: null,
    });

    expect(parsed.transaction_id).toBeNull();
    expect(parsed.fraud_status).toBeNull();
    expect(parsed.payment_type).toBeNull();
  });

  test("requires signature-relevant fields and string gross_amount", () => {
    for (const input of [
      {},
      { ...validNotification, order_id: "" },
      { ...validNotification, signature_key: "" },
      { ...validNotification, gross_amount: 538000 },
    ]) {
      expect(midtransNotificationSchema.safeParse(input).success).toBe(false);
    }
  });
});
