import {
  Prisma,
  type Order,
  type OrderItem,
  type Payment,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type OrderWithPayment = Order & {
  payment: Payment | null;
};

export type PaymentWithOrder = Payment & {
  order: Order & { items: OrderItem[] };
};

export type FindOrderWithPaymentParams = {
  userId: string;
  orderId: string;
};

export type SaveSnapTokenParams = {
  paymentId: string;
  orderId: string;
  userId: string;
  snapToken: string;
  snapRedirectUrl: string;
};

export type PaymentNotificationTarget = "paid" | "failed";

export type ApplyPaymentNotificationParams = {
  paymentId: string;
  target: PaymentNotificationTarget;
  providerTransactionId: string | null;
  providerStatus: string;
  fraudStatus: string | null;
  paymentType: string | null;
  occurredAt: Date;
};

export type ApplyPaymentNotificationResult =
  | { status: "updated" }
  | { status: "no_op" }
  | { status: "not_found" }
  | { status: "amount_mismatch" }
  | { status: "invalid_transition" };

export type PaymentRepository = {
  findOrderWithPayment(
    params: FindOrderWithPaymentParams,
  ): Promise<OrderWithPayment | null>;
  findPaymentWithOrder(paymentId: string): Promise<PaymentWithOrder | null>;
  saveSnapToken(params: SaveSnapTokenParams): Promise<boolean>;
  applyNotification(
    params: ApplyPaymentNotificationParams,
  ): Promise<ApplyPaymentNotificationResult>;
};

const MAX_TRANSACTION_ATTEMPTS = 3;

class InvalidPaymentTransitionError extends Error {
  constructor() {
    super("Payment status transition is not allowed.");
    this.name = "InvalidPaymentTransitionError";
  }
}

function isRetryableTransactionError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

async function runNotificationTransaction(
  params: ApplyPaymentNotificationParams,
): Promise<ApplyPaymentNotificationResult> {
  return prisma.$transaction(
    async (tx) => {
      const lockedPayments = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "payments" WHERE "id" = ${params.paymentId} FOR UPDATE
      `;

      if (lockedPayments.length === 0) {
        return { status: "not_found" };
      }

      const payment = await tx.payment.findUnique({
        where: { id: params.paymentId },
        include: {
          order: {
            include: {
              items: {
                select: { variantId: true, quantity: true },
              },
            },
          },
        },
      });

      if (!payment) {
        return { status: "not_found" };
      }

      if (payment.amount !== payment.order.total) {
        return { status: "amount_mismatch" };
      }

      if (payment.status !== "pending") {
        return { status: "no_op" };
      }

      if (payment.order.status !== "pending") {
        return { status: "invalid_transition" };
      }

      const providerData = {
        providerTransactionId: params.providerTransactionId,
        providerStatus: params.providerStatus,
        fraudStatus: params.fraudStatus,
        paymentType: params.paymentType,
      };

      if (params.target === "paid") {
        const updatedPayment = await tx.payment.updateMany({
          where: { id: payment.id, status: "pending" },
          data: {
            status: "paid",
            ...providerData,
            paidAt: params.occurredAt,
          },
        });

        if (updatedPayment.count !== 1) {
          throw new InvalidPaymentTransitionError();
        }

        const updatedOrder = await tx.order.updateMany({
          where: { id: payment.orderId, status: "pending" },
          data: { status: "processing" },
        });

        if (updatedOrder.count !== 1) {
          throw new InvalidPaymentTransitionError();
        }

        return { status: "updated" };
      }

      const updatedOrder = await tx.order.updateMany({
        where: {
          id: payment.orderId,
          status: "pending",
          stockRestoredAt: null,
        },
        data: {
          status: "cancelled",
          stockRestoredAt: params.occurredAt,
        },
      });

      if (updatedOrder.count !== 1) {
        throw new InvalidPaymentTransitionError();
      }

      const items = [...payment.order.items].sort((left, right) =>
        left.variantId.localeCompare(right.variantId),
      );

      for (const item of items) {
        const restoredVariant = await tx.productVariant.updateMany({
          where: { id: item.variantId },
          data: {
            stockQuantity: { increment: item.quantity },
          },
        });

        if (restoredVariant.count !== 1) {
          throw new Error(
            `Unable to restore stock for variant ${item.variantId}.`,
          );
        }
      }

      const updatedPayment = await tx.payment.updateMany({
        where: { id: payment.id, status: "pending" },
        data: {
          status: "failed",
          ...providerData,
          failedAt: params.occurredAt,
        },
      });

      if (updatedPayment.count !== 1) {
        throw new InvalidPaymentTransitionError();
      }

      return { status: "updated" };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export const paymentRepository: PaymentRepository = {
  findOrderWithPayment(params) {
    return prisma.order.findFirst({
      where: { id: params.orderId, userId: params.userId },
      include: { payment: true },
    });
  },

  findPaymentWithOrder(paymentId) {
    return prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          include: {
            items: {
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            },
          },
        },
      },
    });
  },

  async saveSnapToken(params) {
    const updated = await prisma.payment.updateMany({
      where: {
        id: params.paymentId,
        orderId: params.orderId,
        status: "pending",
        snapToken: null,
        snapRedirectUrl: null,
        order: {
          userId: params.userId,
          status: "pending",
        },
      },
      data: {
        snapToken: params.snapToken,
        snapRedirectUrl: params.snapRedirectUrl,
      },
    });

    return updated.count === 1;
  },

  async applyNotification(params) {
    for (
      let attempt = 1;
      attempt <= MAX_TRANSACTION_ATTEMPTS;
      attempt += 1
    ) {
      try {
        return await runNotificationTransaction(params);
      } catch (error) {
        if (error instanceof InvalidPaymentTransitionError) {
          return { status: "invalid_transition" };
        }

        if (
          isRetryableTransactionError(error) &&
          attempt < MAX_TRANSACTION_ATTEMPTS
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unable to process payment notification.");
  },
};
