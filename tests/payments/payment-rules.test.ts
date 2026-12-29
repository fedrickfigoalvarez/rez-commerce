import { createHash } from "node:crypto";
import { describe, expect, test } from "bun:test";
import { getMidtransConfig } from "@/lib/payments/config";
import {
  mapMidtransTransactionStatus,
  parseMidtransGrossAmount,
  verifyMidtransSignature,
} from "@/lib/payments/rules";

const signatureSecret = "sandbox-signature-secret";

function sign(orderId: string, statusCode: string, grossAmount: string) {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${signatureSecret}`)
    .digest("hex");
}

describe("getMidtransConfig", () => {
  test("reads and trims sandbox credentials from the environment", () => {
    expect(
      getMidtransConfig({
        MIDTRANS_SERVER_KEY: "  sandbox-server-key  ",
        MIDTRANS_SIGNATURE_SECRET_KEY: "  sandbox-signature-secret  ",
      }),
    ).toEqual({
      serverKey: "sandbox-server-key",
      signatureSecretKey: "sandbox-signature-secret",
    });
  });

  test("rejects missing credentials", () => {
    expect(() => getMidtransConfig({})).toThrow(
      "MIDTRANS_SERVER_KEY is not set.",
    );
    expect(() =>
      getMidtransConfig({ MIDTRANS_SERVER_KEY: "sandbox-server-key" }),
    ).toThrow("MIDTRANS_SIGNATURE_SECRET_KEY is not set.");
  });
});

describe("verifyMidtransSignature", () => {
  test("accepts the SHA512 signature computed from raw notification values", () => {
    expect(
      verifyMidtransSignature({
        orderId: "payment-1",
        statusCode: "200",
        grossAmount: "538000.00",
        signatureKey: sign("payment-1", "200", "538000.00"),
        secret: signatureSecret,
      }),
    ).toBe(true);
  });

  test("rejects tampered values and malformed signature lengths", () => {
    const validSignature = sign("payment-1", "200", "538000.00");

    expect(
      verifyMidtransSignature({
        orderId: "payment-2",
        statusCode: "200",
        grossAmount: "538000.00",
        signatureKey: validSignature,
        secret: signatureSecret,
      }),
    ).toBe(false);
    expect(
      verifyMidtransSignature({
        orderId: "payment-1",
        statusCode: "200",
        grossAmount: "538000.00",
        signatureKey: "not-a-sha512-hash",
        secret: signatureSecret,
      }),
    ).toBe(false);
  });
});

describe("parseMidtransGrossAmount", () => {
  test("parses whole-rupiah amounts with optional zero decimals", () => {
    expect(parseMidtransGrossAmount("538000")).toBe(538000);
    expect(parseMidtransGrossAmount("538000.00")).toBe(538000);
    expect(parseMidtransGrossAmount("0")).toBe(0);
  });

  test("rejects fractional, negative, malformed, and oversized amounts", () => {
    for (const value of [
      "538000.50",
      "-1",
      "",
      "1,000",
      "2.147483648e9",
      "2147483648",
    ]) {
      expect(parseMidtransGrossAmount(value)).toBeNull();
    }
  });
});

describe("mapMidtransTransactionStatus", () => {
  test("maps verified success statuses to paid", () => {
    expect(
      mapMidtransTransactionStatus({
        transactionStatus: "settlement",
        fraudStatus: null,
      }),
    ).toBe("paid");
    expect(
      mapMidtransTransactionStatus({
        transactionStatus: "capture",
        fraudStatus: "accept",
      }),
    ).toBe("paid");
  });

  test("maps terminal failure statuses to failed", () => {
    for (const transactionStatus of ["deny", "cancel", "expire", "failure"]) {
      expect(
        mapMidtransTransactionStatus({
          transactionStatus,
          fraudStatus: "accept",
        }),
      ).toBe("failed");
    }
  });

  test("leaves pending, challenged, and out-of-scope statuses as no-op", () => {
    for (const input of [
      { transactionStatus: "pending", fraudStatus: null },
      { transactionStatus: "capture", fraudStatus: "challenge" },
      { transactionStatus: "capture", fraudStatus: null },
      { transactionStatus: "refund", fraudStatus: null },
    ]) {
      expect(mapMidtransTransactionStatus(input)).toBe("noop");
    }
  });
});
