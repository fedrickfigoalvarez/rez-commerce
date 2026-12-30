import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type OrderPaymentStatusRecord = {
  id: string;
  status: OrderStatus;
  payment: { status: PaymentStatus } | null;
};

export type PaymentStatusRepository = {
  findOrderPaymentStatus(params: {
    userId: string;
    orderId: string;
  }): Promise<OrderPaymentStatusRecord | null>;
};

export const paymentStatusRepository: PaymentStatusRepository = {
  findOrderPaymentStatus({ userId, orderId }) {
    return prisma.order.findFirst({
      where: { id: orderId, userId },
      select: {
        id: true,
        status: true,
        payment: { select: { status: true } },
      },
    });
  },
};
