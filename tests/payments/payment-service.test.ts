import { createHash } from "node:crypto";
import { describe, expect, mock, spyOn, test } from "bun:test";
import type {
  Order,
  OrderItem,
  Payment,
} from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  CreateSnapTransactionInput,
  MidtransSnapGateway,
} from "@/lib/payments/midtrans/client";
import type {
  ApplyPaymentNotificationParams,
  ApplyPaymentNotificationResult,
} from "@/lib/payments/repository";

process.env.MIDTRANS_SERVER_KEY = "sandbox-server-key";
process.env.MIDTRANS_SIGNATURE_SECRET_KEY = "sandbox-signature-secret";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const { createSnapPayment, processMidtransNotification } = await import(
  "@/lib/payments/service"
);

const signatureSecret = "sandbox-signature-secret";
const createdAt = new Date("2026-12-29T10:00:00.000Z");
const updatedAt = new Date("2026-12-29T10:01:00.000Z");

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "order-1",
    userId: "user-1",
    addressId: "address-1",
    status: "pending",
    subtotal: 518000,
    shippingFee: 20000,
    total: 538000,
    shippingRecipientName: "Ayu Lestari",
    shippingPhoneNumber: "+62 812-3456-7890",
    shippingAddressLine: "Jl. Melati No. 12",
    shippingCity: "Bandung",
    shippingProvince: "Jawa Barat",
    shippingPostalCode: "40115",
    shippingNotes: null,
    stockRestoredAt: null,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

function makeOrderItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: "order-item-1",
    orderId: "order-1",
    productId: "product-1",
    variantId: "variant-1",
    productName: "Linen Shirt",
    sku: "LINEN-M-SAND",
    size: "M",
    colorName: "Sand",
    colorCode: "#D8C3A5",
    unitPrice: 259000,
    quantity: 2,
    lineTotal: 518000,
    createdAt,
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: "payment-1",
    orderId: "order-1",
    status: "pending",
    amount: 538000,
    snapToken: null,
    snapRedirectUrl: null,
    providerTransactionId: null,
    providerStatus: null,
    fraudStatus: null,
    paymentType: null,
    paidAt: null,
    failedAt: null,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

function createRepository(
  overrides: Partial<{
    findOrderWithPayment: (params: {
      userId: string;
      orderId: string;
    }) => Promise<(Order & { payment: Payment | null }) | null>;
    findPaymentWithOrder: (
      paymentId: string,
    ) => Promise<(Payment & { order: Order & { items: OrderItem[] } }) | null>;
    saveSnapToken: (params: {
      paymentId: string;
      orderId: string;
      userId: string;
      snapToken: string;
      snapRedirectUrl: string;
    }) => Promise<boolean>;
    applyNotification: (
      params: ApplyPaymentNotificationParams,
    ) => Promise<ApplyPaymentNotificationResult>;
  }> = {},
) {
  return {
    findOrderWithPayment: async () => null,
    findPaymentWithOrder: async () => null,
    saveSnapToken: async () => false,
    applyNotification: async (): Promise<ApplyPaymentNotificationResult> => ({
      status: "no_op",
    }),
    ...overrides,
  };
}

function createGateway(
  createSnapTransaction: (
    input: CreateSnapTransactionInput,
  ) => Promise<{ token: string; redirectUrl: string }> = async () => ({
    token: "snap-token-1",
    redirectUrl:
      "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
  }),
): MidtransSnapGateway {
  return { createSnapTransaction };
}

function sign(orderId: string, statusCode: string, grossAmount: string): string {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${signatureSecret}`)
    .digest("hex");
}

function makeNotification(
  overrides: Partial<{
    order_id: string;
    status_code: string;
    gross_amount: string;
    signature_key: string;
    transaction_status: string;
    transaction_id: string | null;
    fraud_status: string | null;
    payment_type: string | null;
  }> = {},
) {
  const orderId = overrides.order_id ?? "payment-1";
  const statusCode = overrides.status_code ?? "200";
  const grossAmount = overrides.gross_amount ?? "538000.00";

  return {
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    signature_key:
      overrides.signature_key ?? sign(orderId, statusCode, grossAmount),
    transaction_status: overrides.transaction_status ?? "settlement",
    transaction_id:
      "transaction_id" in overrides ? overrides.transaction_id : "tx-1",
    fraud_status: "fraud_status" in overrides ? overrides.fraud_status : "accept",
    payment_type: "payment_type" in overrides ? overrides.payment_type : "gopay",
  };
}

async function expectApiError(
  promise: Promise<unknown>,
  expected: { code: ApiErrorCode; status: ApiErrorStatus; message: string },
): Promise<void> {
  let caught: unknown;

  try {
    await promise;
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(ApiError);
  const apiError = caught as ApiError;
  expect(apiError.code).toBe(expected.code);
  expect(apiError.status).toBe(expected.status);
  expect(apiError.message).toBe(expected.message);
}

describe("createSnapPayment", () => {
  test("creates and stores a Snap token using the server-calculated order total", async () => {
    const calls: string[] = [];
    const gatewayCalls: CreateSnapTransactionInput[] = [];
    const savedParams: Array<Record<string, unknown>> = [];
    const repository = createRepository({
      findOrderWithPayment: async (params) => {
        calls.push("findOrderWithPayment");
        expect(params).toEqual({ userId: "user-1", orderId: "order-1" });
        return { ...makeOrder(), payment: makePayment() };
      },
      saveSnapToken: async (params) => {
        calls.push("saveSnapToken");
        savedParams.push(params);
        return true;
      },
    });
    const gateway = createGateway(async (input) => {
      gatewayCalls.push(input);
      return {
        token: "snap-token-1",
        redirectUrl:
          "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
      };
    });

    const result = await createSnapPayment(
      "user-1",
      "order-1",
      repository,
      gateway,
    );

    expect(result).toEqual({
      token: "snap-token-1",
      redirectUrl:
        "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
    });
    expect(gatewayCalls).toEqual([
      { orderId: "payment-1", grossAmount: 538000 },
    ]);
    expect(savedParams).toEqual([
      {
        paymentId: "payment-1",
        orderId: "order-1",
        userId: "user-1",
        snapToken: "snap-token-1",
        snapRedirectUrl:
          "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
      },
    ]);
    expect(calls).toEqual(["findOrderWithPayment", "saveSnapToken"]);
  });

  test("reuses an existing Snap token without calling Midtrans again", async () => {
    let gatewayCalled = false;
    let saveCalled = false;
    const repository = createRepository({
      findOrderWithPayment: async () => ({
        ...makeOrder(),
        payment: makePayment({
          snapToken: "existing-token",
          snapRedirectUrl:
            "https://app.sandbox.midtrans.com/snap/v2/vtweb/existing-token",
        }),
      }),
      saveSnapToken: async () => {
        saveCalled = true;
        return true;
      },
    });
    const gateway = createGateway(async () => {
      gatewayCalled = true;
      return { token: "new-token", redirectUrl: "https://example.com" };
    });

    const result = await createSnapPayment(
      "user-1",
      "order-1",
      repository,
      gateway,
    );

    expect(result).toEqual({
      token: "existing-token",
      redirectUrl:
        "https://app.sandbox.midtrans.com/snap/v2/vtweb/existing-token",
    });
    expect(gatewayCalled).toBe(false);
    expect(saveCalled).toBe(false);
  });

  test("hides missing or non-owned orders", async () => {
    await expectApiError(
      createSnapPayment(
        "user-1",
        "other-order",
        createRepository(),
        createGateway(),
      ),
      { code: "NOT_FOUND", status: 404, message: "Order not found." },
    );
  });

  test("rejects orders or payments that are not pending", async () => {
    for (const record of [
      {
        ...makeOrder({ status: "processing" as const }),
        payment: makePayment(),
      },
      {
        ...makeOrder(),
        payment: makePayment({ status: "paid" as const }),
      },
      { ...makeOrder(), payment: null },
    ]) {
      await expectApiError(
        createSnapPayment(
          "user-1",
          "order-1",
          createRepository({
            findOrderWithPayment: async () => record,
          }),
          createGateway(),
        ),
        {
          code: "INVALID_STATUS_TRANSITION",
          status: 409,
          message: "This order is not payable.",
        },
      );
    }
  });

  test("rejects an inconsistent payment amount", async () => {
    await expectApiError(
      createSnapPayment(
        "user-1",
        "order-1",
        createRepository({
          findOrderWithPayment: async () => ({
            ...makeOrder(),
            payment: makePayment({ amount: 1 }),
          }),
        }),
        createGateway(),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Payment amount does not match the order total.",
      },
    );
  });

  test("maps Midtrans failures to service unavailable", async () => {
    const errorLog = spyOn(console, "error").mockImplementation(() => {});

    try {
      await expectApiError(
        createSnapPayment(
          "user-1",
          "order-1",
          createRepository({
            findOrderWithPayment: async () => ({
              ...makeOrder(),
              payment: makePayment(),
            }),
          }),
          createGateway(async () => {
            throw new Error("Midtrans offline");
          }),
        ),
        {
          code: "SERVICE_UNAVAILABLE",
          status: 503,
          message:
            "Payment service is temporarily unavailable. Please try again.",
        },
      );
    } finally {
      errorLog.mockRestore();
    }
  });

  test("reuses a token saved by a concurrent request when the conditional save loses", async () => {
    const repository = createRepository({
      findOrderWithPayment: async () => ({
        ...makeOrder(),
        payment: makePayment({
          snapToken: "saved-token",
          snapRedirectUrl:
            "https://app.sandbox.midtrans.com/snap/v2/vtweb/saved-token",
        }),
      }),
      saveSnapToken: async () => false,
    });

    const result = await createSnapPayment(
      "user-1",
      "order-1",
      repository,
      createGateway(),
    );

    expect(result).toEqual({
      token: "saved-token",
      redirectUrl:
        "https://app.sandbox.midtrans.com/snap/v2/vtweb/saved-token",
    });
  });

  test("rejects saving a token when the order stopped being payable", async () => {
    await expectApiError(
      createSnapPayment(
        "user-1",
        "order-1",
        createRepository({
          findOrderWithPayment: async () => ({
            ...makeOrder(),
            payment: makePayment(),
          }),
          saveSnapToken: async () => false,
        }),
        createGateway(),
      ),
      {
        code: "INVALID_STATUS_TRANSITION",
        status: 409,
        message: "This order is no longer payable.",
      },
    );
  });
});

describe("processMidtransNotification", () => {
  test("rejects a notification with an invalid signature before reading the payment", async () => {
    let findCalled = false;

    await expectApiError(
      processMidtransNotification(
        makeNotification({ signature_key: "invalid" }),
        createRepository({
          findPaymentWithOrder: async () => {
            findCalled = true;
            return null;
          },
        }),
      ),
      {
        code: "FORBIDDEN",
        status: 403,
        message: "Invalid notification signature.",
      },
    );
    expect(findCalled).toBe(false);
  });

  test("returns not found for an unknown payment", async () => {
    await expectApiError(
      processMidtransNotification(makeNotification(), createRepository()),
      { code: "NOT_FOUND", status: 404, message: "Payment not found." },
    );
  });

  test("rejects a verified notification whose amount does not match", async () => {
    const repository = createRepository({
      findPaymentWithOrder: async () => ({
        ...makePayment(),
        order: { ...makeOrder(), items: [makeOrderItem()] },
      }),
    });

    await expectApiError(
      processMidtransNotification(
        makeNotification({ gross_amount: "1000.00" }),
        repository,
      ),
      {
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The request is invalid.",
      },
    );
  });

  test("leaves pending and challenged notifications as no-ops", async () => {
    let applyCalled = false;
    const repository = createRepository({
      findPaymentWithOrder: async () => ({
        ...makePayment(),
        order: { ...makeOrder(), items: [makeOrderItem()] },
      }),
      applyNotification: async () => {
        applyCalled = true;
        return { status: "updated" };
      },
    });

    for (const notification of [
      makeNotification({ transaction_status: "pending" }),
      makeNotification({
        transaction_status: "capture",
        fraud_status: "challenge",
      }),
    ]) {
      expect(
        await processMidtransNotification(notification, repository),
      ).toEqual({ received: true });
    }

    expect(applyCalled).toBe(false);
  });

  test("applies verified successful notifications as paid", async () => {
    let received: ApplyPaymentNotificationParams | undefined;
    const repository = createRepository({
      findPaymentWithOrder: async () => ({
        ...makePayment(),
        order: { ...makeOrder(), items: [makeOrderItem()] },
      }),
      applyNotification: async (params) => {
        received = params;
        return { status: "updated" };
      },
    });

    const result = await processMidtransNotification(
      makeNotification(),
      repository,
    );

    expect(result).toEqual({ received: true });
    expect(received).toMatchObject({
      paymentId: "payment-1",
      target: "paid",
      providerTransactionId: "tx-1",
      providerStatus: "settlement",
      fraudStatus: "accept",
      paymentType: "gopay",
    });
    expect(received?.occurredAt).toBeInstanceOf(Date);
  });

  test("applies verified failure notifications as failed", async () => {
    let received: ApplyPaymentNotificationParams | undefined;
    const repository = createRepository({
      findPaymentWithOrder: async () => ({
        ...makePayment(),
        order: { ...makeOrder(), items: [makeOrderItem()] },
      }),
      applyNotification: async (params) => {
        received = params;
        return { status: "updated" };
      },
    });

    const result = await processMidtransNotification(
      makeNotification({
        transaction_status: "expire",
        fraud_status: null,
        payment_type: "bank_transfer",
      }),
      repository,
    );

    expect(result).toEqual({ received: true });
    expect(received).toMatchObject({
      target: "failed",
      providerStatus: "expire",
      fraudStatus: null,
      paymentType: "bank_transfer",
    });
  });

  test("acknowledges repeated notifications without changing state", async () => {
    const result = await processMidtransNotification(
      makeNotification(),
      createRepository({
        findPaymentWithOrder: async () => ({
          ...makePayment(),
          order: { ...makeOrder({ status: "processing" }), items: [] },
        }),
        applyNotification: async () => ({ status: "no_op" }),
      }),
    );

    expect(result).toEqual({ received: true });
  });

  test("rejects invalid state transitions from the repository", async () => {
    await expectApiError(
      processMidtransNotification(
        makeNotification(),
        createRepository({
          findPaymentWithOrder: async () => ({
            ...makePayment(),
            order: { ...makeOrder(), items: [makeOrderItem()] },
          }),
          applyNotification: async () => ({
            status: "invalid_transition",
          }),
        }),
      ),
      {
        code: "INVALID_STATUS_TRANSITION",
        status: 409,
        message: "Payment status transition is not allowed.",
      },
    );
  });

  test("maps a repository amount mismatch back to validation error", async () => {
    await expectApiError(
      processMidtransNotification(
        makeNotification(),
        createRepository({
          findPaymentWithOrder: async () => ({
            ...makePayment(),
            order: { ...makeOrder(), items: [makeOrderItem()] },
          }),
          applyNotification: async () => ({ status: "amount_mismatch" }),
        }),
      ),
      {
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The request is invalid.",
      },
    );
  });
});
