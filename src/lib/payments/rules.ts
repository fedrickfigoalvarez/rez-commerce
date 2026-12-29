import { createHash, timingSafeEqual } from "node:crypto";
import { MAX_ORDER_AMOUNT } from "@/lib/orders/rules";

export type VerifyMidtransSignatureInput = {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  secret: string;
};

export function verifyMidtransSignature(
  input: VerifyMidtransSignatureInput,
): boolean {
  const expected = createHash("sha512")
    .update(
      `${input.orderId}${input.statusCode}${input.grossAmount}${input.secret}`,
    )
    .digest("hex");
  const receivedBuffer = Buffer.from(input.signatureKey, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(receivedBuffer, expectedBuffer);
}

export function parseMidtransGrossAmount(rawAmount: string): number | null {
  const match = /^(\d+)(?:\.0+)?$/.exec(rawAmount);

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);

  if (!Number.isSafeInteger(amount) || amount > MAX_ORDER_AMOUNT) {
    return null;
  }

  return amount;
}

export type MidtransPaymentTarget = "paid" | "failed" | "noop";

export function mapMidtransTransactionStatus({
  transactionStatus,
  fraudStatus,
}: {
  transactionStatus: string;
  fraudStatus: string | null;
}): MidtransPaymentTarget {
  switch (transactionStatus) {
    case "settlement":
      return "paid";
    case "capture":
      return fraudStatus === "accept" ? "paid" : "noop";
    case "deny":
    case "cancel":
    case "expire":
    case "failure":
      return "failed";
    default:
      return "noop";
  }
}
