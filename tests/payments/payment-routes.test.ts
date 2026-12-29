import { createHash } from "node:crypto";
import { beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import type {
  Order,
  OrderItem,
  Payment,
} from "@/generated/prisma/client";
import type {
  ApplyPaymentNotificationParams,
  ApplyPaymentNotificationResult,
  SaveSnapTokenParams,
} from "@/lib/payments/repository";

type GuardMode = "customer" | "unauthenticated";

let guardMode: GuardMode = "customer";
let orderRecord:
  | (Order & { payment: Payment | null })
  | null = null;
let paymentRecord:
  | (Payment & { order: Order & { items: OrderItem[] } })
  | null = null;
let saveSnapTokenResult = true;
let applyNotificationResult: ApplyPaymentNotificationResult = {
  status: "updated",
};
let gatewayShouldFail = false;

const repositoryCalls: Array<{ name: string; args: unknown }> = [];
const gatewayCalls: Array<{ orderId: string; grossAmount: number }> = [];

process.env.MIDTRANS_SERVER_KEY = "sandbox-server-key";
process.env.MIDTRANS_SIGNATURE_SECRET_KEY = "sandbox-signature-secret";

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

function sign(orderId: string, statusCode: string, grossAmount: string): string {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${signatureSecret}`)
    .digest("hex");
}

function makeNotificationBody(
  overrides: Partial<{
    order_id: string;
    status_code: string;
    gross_amount: string;
    signature_key: string;
    transaction_status: string;
    transaction_id: string;
    fraud_status: string;
    payment_type: string;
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
    transaction_id: overrides.transaction_id ?? "tx-1",
    fraud_status: overrides.fraud_status ?? "accept",
    payment_type: overrides.payment_type ?? "gopay",
  };
}

mock.module("server-only", () => ({}));

mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async () => {
        if (guardMode === "unauthenticated") {
          return null;
        }

        return {
          user: {
            id: "user-1",
            name: "Customer",
            email: "customer@example.com",
            role: "customer",
          },
        };
      },
    },
  },
}));

mock.module("@/lib/payments/repository", () => ({
  paymentRepository: {
    findOrderWithPayment: async (params: unknown) => {
      repositoryCalls.push({ name: "findOrderWithPayment", args: params });
      return orderRecord;
    },
    findPaymentWithOrder: async (paymentId: string) => {
      repositoryCalls.push({ name: "findPaymentWithOrder", args: paymentId });
      return paymentRecord;
    },
    saveSnapToken: async (params: SaveSnapTokenParams) => {
      repositoryCalls.push({ name: "saveSnapToken", args: params });
      return saveSnapTokenResult;
    },
    applyNotification: async (params: ApplyPaymentNotificationParams) => {
      repositoryCalls.push({ name: "applyNotification", args: params });
      return applyNotificationResult;
    },
  },
}));

mock.module("@/lib/payments/midtrans/client", () => ({
  midtransSnapGateway: {
    createSnapTransaction: async (input: {
      orderId: string;
      grossAmount: number;
    }) => {
      gatewayCalls.push(input);

      if (gatewayShouldFail) {
        throw new Error("Midtrans offline");
      }

      return {
        token: "snap-token-1",
        redirectUrl:
          "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
      };
    },
  },
}));

const orderPaymentsRoute = await import(
  "@/app/api/v1/orders/[id]/payments/route"
);
const notificationRoute = await import(
  "@/app/api/v1/payments/midtrans/notification/route"
);

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function readError(response: Response) {
  return (await response.json()) as {
    success: false;
    error: {
      code: string;
      message: string;
      details?: Array<{ field?: string; message: string }>;
    };
  };
}

beforeEach(() => {
  guardMode = "customer";
  orderRecord = { ...makeOrder(), payment: makePayment() };
  paymentRecord = {
    ...makePayment(),
    order: { ...makeOrder(), items: [makeOrderItem()] },
  };
  saveSnapTokenResult = true;
  applyNotificationResult = { status: "updated" };
  gatewayShouldFail = false;
  repositoryCalls.length = 0;
  gatewayCalls.length = 0;
});

describe("POST /api/v1/orders/:id/payments", () => {
  const context = { params: Promise.resolve({ id: "order-1" }) };

  test("requires authentication before touching payment state", async () => {
    guardMode = "unauthenticated";

    const response = await orderPaymentsRoute.POST(
      new Request("http://localhost/api/v1/orders/order-1/payments", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
    expect(repositoryCalls).toHaveLength(0);
    expect(gatewayCalls).toHaveLength(0);
  });

  test("validates the order id before calling services", async () => {
    const response = await orderPaymentsRoute.POST(
      new Request("http://localhost/api/v1/orders/bad/payments", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "a".repeat(101) }) },
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("params.id");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("creates a Snap token for an owned payable order", async () => {
    const response = await orderPaymentsRoute.POST(
      new Request("http://localhost/api/v1/orders/order-1/payments", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      success: true,
      data: {
        token: "snap-token-1",
        redirectUrl:
          "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
      },
    });
    expect(gatewayCalls).toEqual([
      { orderId: "payment-1", grossAmount: 538000 },
    ]);
    expect(repositoryCalls).toEqual([
      {
        name: "findOrderWithPayment",
        args: { userId: "user-1", orderId: "order-1" },
      },
      {
        name: "saveSnapToken",
        args: {
          paymentId: "payment-1",
          orderId: "order-1",
          userId: "user-1",
          snapToken: "snap-token-1",
          snapRedirectUrl:
            "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
        },
      },
    ]);
  });

  test("hides missing or non-owned orders", async () => {
    orderRecord = null;

    const response = await orderPaymentsRoute.POST(
      new Request("http://localhost/api/v1/orders/other-order/payments", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
    expect(gatewayCalls).toHaveLength(0);
  });

  test("rejects orders that are not payable", async () => {
    orderRecord = {
      ...makeOrder({ status: "processing" }),
      payment: makePayment(),
    };

    const response = await orderPaymentsRoute.POST(
      new Request("http://localhost/api/v1/orders/order-1/payments", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error).toMatchObject({
      code: "INVALID_STATUS_TRANSITION",
      message: "This order is not payable.",
    });
    expect(gatewayCalls).toHaveLength(0);
  });

  test("returns service unavailable when Midtrans cannot be reached", async () => {
    gatewayShouldFail = true;
    const errorLog = spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await orderPaymentsRoute.POST(
        new Request("http://localhost/api/v1/orders/order-1/payments", {
          method: "POST",
        }),
        context,
      );

      expect(response.status).toBe(503);
      expect((await readError(response)).error).toMatchObject({
        code: "SERVICE_UNAVAILABLE",
        message:
          "Payment service is temporarily unavailable. Please try again.",
      });
    } finally {
      errorLog.mockRestore();
    }
  });
});

describe("POST /api/v1/payments/midtrans/notification", () => {
  test("verifies and applies a paid notification using only server-side state", async () => {
    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        {
          ...makeNotificationBody(),
          future_field: "ignored",
        },
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      success: true,
      data: { received: true },
    });
    expect(repositoryCalls[0]).toEqual({
      name: "findPaymentWithOrder",
      args: "payment-1",
    });
    expect(repositoryCalls[1]?.name).toBe("applyNotification");
    expect(repositoryCalls[1]?.args).toMatchObject({
      paymentId: "payment-1",
      target: "paid",
      providerTransactionId: "tx-1",
      providerStatus: "settlement",
      fraudStatus: "accept",
      paymentType: "gopay",
    });
  });

  test("rejects invalid payloads before processing", async () => {
    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        { order_id: "payment-1" },
      ),
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects a tampered signature with forbidden", async () => {
    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        makeNotificationBody({ signature_key: "0".repeat(128) }),
      ),
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error).toMatchObject({
      code: "FORBIDDEN",
      message: "Invalid notification signature.",
    });
    expect(repositoryCalls).toHaveLength(0);
  });

  test("returns not found for a verified unknown payment", async () => {
    paymentRecord = null;

    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        makeNotificationBody(),
      ),
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });

  test("rejects a signed amount that differs from the payment", async () => {
    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        makeNotificationBody({ gross_amount: "1000.00" }),
      ),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.gross_amount");
    expect(
      repositoryCalls.filter((call) => call.name === "applyNotification"),
    ).toHaveLength(0);
  });

  test("acknowledges pending notifications without changing state", async () => {
    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        makeNotificationBody({
          transaction_status: "pending",
          fraud_status: "challenge",
        }),
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: { received: true },
    });
    expect(
      repositoryCalls.filter((call) => call.name === "applyNotification"),
    ).toHaveLength(0);
  });

  test("rejects invalid state transitions from the repository", async () => {
    applyNotificationResult = { status: "invalid_transition" };

    const response = await notificationRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/payments/midtrans/notification",
        makeNotificationBody(),
      ),
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error).toMatchObject({
      code: "INVALID_STATUS_TRANSITION",
      message: "Payment status transition is not allowed.",
    });
  });

  test("requires application/json content type", async () => {
    const response = await notificationRoute.POST(
      new Request(
        "http://localhost/api/v1/payments/midtrans/notification",
        {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: "notify",
        },
      ),
    );

    expect(response.status).toBe(415);
    expect((await readError(response)).error.code).toBe(
      "UNSUPPORTED_MEDIA_TYPE",
    );
  });
});
