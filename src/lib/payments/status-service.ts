import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  paymentStatusRepository,
  type PaymentStatusRepository,
} from "@/lib/payments/status-repository";

export type OrderPaymentStatusDto = {
  orderId: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
};

export async function getOrderPaymentStatus(
  userId: string,
  orderId: string,
  repository: PaymentStatusRepository = paymentStatusRepository,
): Promise<OrderPaymentStatusDto> {
  const order = await repository.findOrderPaymentStatus({ userId, orderId });

  if (!order || !order.payment) {
    throw ApiError.notFound("Order not found.");
  }

  return {
    orderId: order.id,
    orderStatus: order.status,
    paymentStatus: order.payment.status,
  };
}
