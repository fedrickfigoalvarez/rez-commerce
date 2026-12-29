import { beforeEach, describe, expect, mock, test } from "bun:test";
import { Prisma } from "@/generated/prisma/client";
import type {
  OrderWithPayment,
  PaymentWithOrder,
} from "@/lib/payments/repository";

type FakeOrderStatus =
  | "pending"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";
type FakePaymentStatus = "pending" | "paid" | "failed" | "refunded";

type FakeOrderItem = {
  variantId: string;
  quantity: number;
};

type FakeOrder = {
  id: string;
  userId: string;
  status: FakeOrderStatus;
  total: number;
  stockRestoredAt: Date | null;
  items: FakeOrderItem[];
};

type FakePayment = {
  id: string;
  orderId: string;
  status: FakePaymentStatus;
  amount: number;
  snapToken: string | null;
  snapRedirectUrl: string | null;
  providerTransactionId: string | null;
  providerStatus: string | null;
  fraudStatus: string | null;
  paymentType: string | null;
  paidAt: Date | null;
  failedAt: Date | null;
};

type FakeState = {
  order: FakeOrder | null;
  payment: FakePayment | null;
  variants: Record<string, number>;
  failRestockVariantId: string | null;
};

type TransactionCallback = (tx: unknown) => Promise<unknown>;

const occurredAt = new Date("2026-12-29T11:00:00.000Z");
const laterAt = new Date("2026-12-29T11:05:00.000Z");

let state: FakeState;
let transactionRunner:
  | ((callback: TransactionCallback, options: unknown) => Promise<unknown>)
  | null = null;
let transactionAttempts = 0;
let lastTransactionOptions: unknown = null;
let callOrder: string[] = [];
const topLevelCalls: Array<{ name: string; args: unknown }> = [];
let findOrderResult: OrderWithPayment | null = null;
let findPaymentResult: PaymentWithOrder | null = null;
let updateManyResultCount = 1;

mock.module("@/lib/db/prisma", () => ({
  prisma: {
    $transaction: (callback: TransactionCallback, options: unknown) => {
      if (!transactionRunner) {
        throw new Error("Transaction runner is not configured.");
      }

      return transactionRunner(callback, options);
    },
    order: {
      findFirst: async (args: unknown) => {
        topLevelCalls.push({ name: "order.findFirst", args });
        return findOrderResult;
      },
    },
    payment: {
      findUnique: async (args: unknown) => {
        topLevelCalls.push({ name: "payment.findUnique", args });
        return findPaymentResult;
      },
      updateMany: async (args: unknown) => {
        topLevelCalls.push({ name: "payment.updateMany", args });
        return { count: updateManyResultCount };
      },
    },
  },
}));

const { paymentRepository } = await import("@/lib/payments/repository");

function makeState(): FakeState {
  return {
    order: {
      id: "order-1",
      userId: "user-1",
      status: "pending",
      total: 538000,
      stockRestoredAt: null,
      items: [
        { variantId: "variant-2", quantity: 1 },
        { variantId: "variant-1", quantity: 2 },
      ],
    },
    payment: {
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
    },
    variants: {
      "variant-1": 10,
      "variant-2": 5,
    },
    failRestockVariantId: null,
  };
}

function createFakeTx(txState: FakeState) {
  return {
    $queryRaw: async () => {
      callOrder.push("lockPayment");
      return txState.payment ? [{ id: txState.payment.id }] : [];
    },
    payment: {
      findUnique: async () => {
        callOrder.push("payment.findUnique");

        if (!txState.payment || !txState.order) {
          return null;
        }

        return {
          ...txState.payment,
          order: {
            ...txState.order,
            items: txState.order.items.map((item) => ({ ...item })),
          },
        };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status?: FakePaymentStatus };
        data: Partial<FakePayment>;
      }) => {
        callOrder.push("payment.updateMany");

        if (
          !txState.payment ||
          txState.payment.id !== where.id ||
          (where.status !== undefined &&
            txState.payment.status !== where.status)
        ) {
          return { count: 0 };
        }

        Object.assign(txState.payment, data);
        return { count: 1 };
      },
    },
    order: {
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          id: string;
          status?: FakeOrderStatus;
          stockRestoredAt?: null;
        };
        data: Partial<FakeOrder>;
      }) => {
        callOrder.push("order.updateMany");

        if (
          !txState.order ||
          txState.order.id !== where.id ||
          (where.status !== undefined &&
            txState.order.status !== where.status) ||
          (where.stockRestoredAt === null &&
            txState.order.stockRestoredAt !== null)
        ) {
          return { count: 0 };
        }

        Object.assign(txState.order, data);
        return { count: 1 };
      },
    },
    productVariant: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { stockQuantity: { increment?: number; decrement?: number } };
      }) => {
        callOrder.push(`restock:${where.id}`);

        if (
          txState.failRestockVariantId === where.id ||
          txState.variants[where.id] === undefined
        ) {
          return { count: 0 };
        }

        const increment = data.stockQuantity.increment ?? 0;
        const decrement = data.stockQuantity.decrement ?? 0;
        txState.variants[where.id] =
          txState.variants[where.id] + increment - decrement;

        return { count: 1 };
      },
    },
  };
}

function applyPaid(overrides: Record<string, unknown> = {}) {
  return paymentRepository.applyNotification({
    paymentId: "payment-1",
    target: "paid",
    providerTransactionId: "tx-1",
    providerStatus: "settlement",
    fraudStatus: "accept",
    paymentType: "gopay",
    occurredAt,
    ...overrides,
  });
}

function applyFailed(overrides: Record<string, unknown> = {}) {
  return paymentRepository.applyNotification({
    paymentId: "payment-1",
    target: "failed",
    providerTransactionId: "tx-1",
    providerStatus: "expire",
    fraudStatus: null,
    paymentType: "bank_transfer",
    occurredAt,
    ...overrides,
  });
}

beforeEach(() => {
  state = makeState();
  transactionAttempts = 0;
  lastTransactionOptions = null;
  callOrder = [];
  topLevelCalls.length = 0;
  findOrderResult = null;
  findPaymentResult = null;
  updateManyResultCount = 1;
  transactionRunner = async (callback, options) => {
    transactionAttempts += 1;
    lastTransactionOptions = options;
    const snapshot = structuredClone(state);

    try {
      return await callback(createFakeTx(state));
    } catch (error) {
      Object.assign(state, snapshot);
      throw error;
    }
  };
});

describe("paymentRepository reads", () => {
  test("findOrderWithPayment scopes to the user and includes the payment", async () => {
    findOrderResult = {
      id: "order-1",
      payment: { id: "payment-1" },
    } as OrderWithPayment;

    const result = await paymentRepository.findOrderWithPayment({
      userId: "user-1",
      orderId: "order-1",
    });

    expect(result).toBe(findOrderResult);
    expect(topLevelCalls).toEqual([
      {
        name: "order.findFirst",
        args: {
          where: { id: "order-1", userId: "user-1" },
          include: { payment: true },
        },
      },
    ]);
  });

  test("findPaymentWithOrder includes ordered order items", async () => {
    findPaymentResult = { id: "payment-1" } as PaymentWithOrder;

    const result = await paymentRepository.findPaymentWithOrder("payment-1");

    expect(result).toBe(findPaymentResult);
    expect(topLevelCalls).toEqual([
      {
        name: "payment.findUnique",
        args: {
          where: { id: "payment-1" },
          include: {
            order: {
              include: {
                items: {
                  orderBy: [{ createdAt: "asc" }, { id: "asc" }],
                },
              },
            },
          },
        },
      },
    ]);
  });
});

describe("paymentRepository.saveSnapToken", () => {
  test("persists the Snap token only while the order and payment are pending", async () => {
    updateManyResultCount = 1;

    const saved = await paymentRepository.saveSnapToken({
      paymentId: "payment-1",
      orderId: "order-1",
      userId: "user-1",
      snapToken: "snap-token-1",
      snapRedirectUrl:
        "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
    });

    expect(saved).toBe(true);
    expect(topLevelCalls).toEqual([
      {
        name: "payment.updateMany",
        args: {
          where: {
            id: "payment-1",
            orderId: "order-1",
            status: "pending",
            snapToken: null,
            snapRedirectUrl: null,
            order: {
              userId: "user-1",
              status: "pending",
            },
          },
          data: {
            snapToken: "snap-token-1",
            snapRedirectUrl:
              "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
          },
        },
      },
    ]);
  });

  test("returns false when a conditional update does not match", async () => {
    updateManyResultCount = 0;

    const saved = await paymentRepository.saveSnapToken({
      paymentId: "payment-1",
      orderId: "order-1",
      userId: "user-1",
      snapToken: "snap-token-1",
      snapRedirectUrl: "https://example.com/snap-token-1",
    });

    expect(saved).toBe(false);
  });
});

describe("paymentRepository.applyNotification", () => {
  test("marks a pending payment paid and moves the order to processing", async () => {
    const result = await applyPaid();

    expect(result).toEqual({ status: "updated" });
    expect(state.payment).toMatchObject({
      status: "paid",
      providerTransactionId: "tx-1",
      providerStatus: "settlement",
      fraudStatus: "accept",
      paymentType: "gopay",
      paidAt: occurredAt,
      failedAt: null,
    });
    expect(state.order?.status).toBe("processing");
    expect(state.order?.stockRestoredAt).toBeNull();
    expect(state.variants).toEqual({
      "variant-1": 10,
      "variant-2": 5,
    });
    expect(lastTransactionOptions).toEqual({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transactionAttempts).toBe(1);
    expect(callOrder.indexOf("lockPayment")).toBeLessThan(
      callOrder.indexOf("payment.findUnique"),
    );
  });

  test("marks a pending payment failed, cancels the order, and restores stock once", async () => {
    const result = await applyFailed();

    expect(result).toEqual({ status: "updated" });
    expect(state.payment).toMatchObject({
      status: "failed",
      providerTransactionId: "tx-1",
      providerStatus: "expire",
      fraudStatus: null,
      paymentType: "bank_transfer",
      failedAt: occurredAt,
      paidAt: null,
    });
    expect(state.order).toMatchObject({
      status: "cancelled",
      stockRestoredAt: occurredAt,
    });
    expect(state.variants).toEqual({
      "variant-1": 12,
      "variant-2": 6,
    });
    expect(callOrder.indexOf("restock:variant-1")).toBeLessThan(
      callOrder.indexOf("restock:variant-2"),
    );
  });

  test("treats repeated failure notifications as no-ops without double-restocking", async () => {
    await applyFailed();
    callOrder = [];

    const repeated = await applyFailed({ occurredAt: laterAt });

    expect(repeated).toEqual({ status: "no_op" });
    expect(state.payment?.status).toBe("failed");
    expect(state.order).toMatchObject({
      status: "cancelled",
      stockRestoredAt: occurredAt,
    });
    expect(state.variants).toEqual({
      "variant-1": 12,
      "variant-2": 6,
    });
    expect(callOrder).toEqual(["lockPayment", "payment.findUnique"]);
  });

  test("never downgrades a paid payment on a late failure notification", async () => {
    await applyPaid();
    callOrder = [];

    const lateFailure = await applyFailed({ occurredAt: laterAt });

    expect(lateFailure).toEqual({ status: "no_op" });
    expect(state.payment?.status).toBe("paid");
    expect(state.order?.status).toBe("processing");
    expect(state.order?.stockRestoredAt).toBeNull();
    expect(state.variants).toEqual({
      "variant-1": 10,
      "variant-2": 5,
    });
    expect(callOrder).toEqual(["lockPayment", "payment.findUnique"]);
  });

  test("rejects an inconsistent order state without changing anything", async () => {
    if (state.order) {
      state.order.status = "processing";
    }

    const result = await applyPaid();

    expect(result).toEqual({ status: "invalid_transition" });
    expect(state.payment?.status).toBe("pending");
    expect(state.order?.status).toBe("processing");
    expect(callOrder).toEqual(["lockPayment", "payment.findUnique"]);
  });

  test("returns not_found when the payment does not exist", async () => {
    state.payment = null;

    const result = await applyPaid();

    expect(result).toEqual({ status: "not_found" });
    expect(callOrder).toEqual(["lockPayment"]);
  });

  test("returns amount_mismatch without changing anything", async () => {
    if (state.payment) {
      state.payment.amount = 1;
    }

    const result = await applyFailed();

    expect(result).toEqual({ status: "amount_mismatch" });
    expect(state.payment?.status).toBe("pending");
    expect(state.order?.status).toBe("pending");
    expect(callOrder).toEqual(["lockPayment", "payment.findUnique"]);
  });

  test("rolls back the whole failure transition if restocking fails", async () => {
    state.failRestockVariantId = "variant-2";

    await expect(applyFailed()).rejects.toThrow(
      "Unable to restore stock for variant variant-2.",
    );

    expect(state.payment?.status).toBe("pending");
    expect(state.order).toMatchObject({
      status: "pending",
      stockRestoredAt: null,
    });
    expect(state.variants).toEqual({
      "variant-1": 10,
      "variant-2": 5,
    });
  });

  test("retries serializable transaction conflicts", async () => {
    const baseRunner = transactionRunner;
    let attempts = 0;
    transactionRunner = async (callback, options) => {
      attempts += 1;

      if (attempts === 1) {
        throw new Prisma.PrismaClientKnownRequestError(
          "serialization conflict",
          {
            code: "P2034",
            clientVersion: "test",
          },
        );
      }

      if (!baseRunner) {
        throw new Error("Base transaction runner is not configured.");
      }

      return baseRunner(callback, options);
    };

    const result = await applyPaid();

    expect(result).toEqual({ status: "updated" });
    expect(attempts).toBe(2);
    expect(state.payment?.status).toBe("paid");
    expect(state.order?.status).toBe("processing");
  });
});
