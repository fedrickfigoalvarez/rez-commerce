import { ApiError } from "@/lib/api/errors";
import { getMidtransConfig } from "@/lib/payments/config";
import {
  midtransSnapGateway,
  type MidtransSnapGateway,
} from "@/lib/payments/midtrans/client";
import {
  paymentRepository,
  type PaymentRepository,
  type PaymentWithOrder,
} from "@/lib/payments/repository";
import {
  mapMidtransTransactionStatus,
  parseMidtransGrossAmount,
  verifyMidtransSignature,
} from "@/lib/payments/rules";
import type { MidtransNotificationInput } from "@/lib/payments/schemas";

export type SnapPaymentDto = {
  token: string;
  redirectUrl: string;
};

export type PaymentNotificationAckDto = {
  received: true;
};

function paymentNotFoundError(): ApiError {
  return ApiError.notFound("Order not found.");
}

function invalidPaymentTransitionError(message: string): ApiError {
  return new ApiError("INVALID_STATUS_TRANSITION", message);
}

function amountMismatchError(): ApiError {
  return new ApiError("VALIDATION_ERROR", "The request is invalid.", {
    details: [
      {
        field: "body.gross_amount",
        message: "Gross amount does not match the payment.",
      },
    ],
  });
}

export async function createSnapPayment(
  userId: string,
  orderId: string,
  repository: PaymentRepository = paymentRepository,
  gateway: MidtransSnapGateway = midtransSnapGateway,
): Promise<SnapPaymentDto> {
  const order = await repository.findOrderWithPayment({ userId, orderId });

  if (!order) {
    throw paymentNotFoundError();
  }

  const payment = order.payment;

  if (
    !payment ||
    order.status !== "pending" ||
    payment.status !== "pending"
  ) {
    throw invalidPaymentTransitionError("This order is not payable.");
  }

  if (payment.amount !== order.total) {
    throw ApiError.conflict(
      "Payment amount does not match the order total.",
    );
  }

  if (payment.snapToken && payment.snapRedirectUrl) {
    return {
      token: payment.snapToken,
      redirectUrl: payment.snapRedirectUrl,
    };
  }

  let transaction;

  try {
    transaction = await gateway.createSnapTransaction({
      orderId: payment.id,
      grossAmount: order.total,
    });
  } catch (error) {
    console.error("Midtrans Snap request failed:", error);
    throw new ApiError(
      "SERVICE_UNAVAILABLE",
      "Payment service is temporarily unavailable. Please try again.",
    );
  }

  const saved = await repository.saveSnapToken({
    paymentId: payment.id,
    orderId: order.id,
    userId,
    snapToken: transaction.token,
    snapRedirectUrl: transaction.redirectUrl,
  });

  if (!saved) {
    const currentOrder = await repository.findOrderWithPayment({
      userId,
      orderId,
    });
    const currentPayment = currentOrder?.payment;

    if (
      currentOrder?.status === "pending" &&
      currentPayment?.status === "pending" &&
      currentPayment.amount === currentOrder.total &&
      currentPayment.snapToken &&
      currentPayment.snapRedirectUrl
    ) {
      return {
        token: currentPayment.snapToken,
        redirectUrl: currentPayment.snapRedirectUrl,
      };
    }

    throw invalidPaymentTransitionError("This order is no longer payable.");
  }

  return transaction;
}

function validateNotificationAmount(
  payment: PaymentWithOrder,
  grossAmount: string,
): void {
  const parsedAmount = parseMidtransGrossAmount(grossAmount);

  if (
    parsedAmount === null ||
    payment.amount !== parsedAmount ||
    payment.order.total !== parsedAmount
  ) {
    throw amountMismatchError();
  }
}

export async function processMidtransNotification(
  input: MidtransNotificationInput,
  repository: PaymentRepository = paymentRepository,
): Promise<PaymentNotificationAckDto> {
  const { signatureSecretKey } = getMidtransConfig();
  const isValidSignature = verifyMidtransSignature({
    orderId: input.order_id,
    statusCode: input.status_code,
    grossAmount: input.gross_amount,
    signatureKey: input.signature_key,
    secret: signatureSecretKey,
  });

  if (!isValidSignature) {
    throw ApiError.forbidden("Invalid notification signature.");
  }

  const payment = await repository.findPaymentWithOrder(input.order_id);

  if (!payment) {
    throw ApiError.notFound("Payment not found.");
  }

  validateNotificationAmount(payment, input.gross_amount);

  const target = mapMidtransTransactionStatus({
    transactionStatus: input.transaction_status,
    fraudStatus: input.fraud_status ?? null,
  });

  if (target === "noop") {
    return { received: true };
  }

  const result = await repository.applyNotification({
    paymentId: payment.id,
    target,
    providerTransactionId: input.transaction_id ?? null,
    providerStatus: input.transaction_status,
    fraudStatus: input.fraud_status ?? null,
    paymentType: input.payment_type ?? null,
    occurredAt: new Date(),
  });

  switch (result.status) {
    case "updated":
    case "no_op":
      return { received: true };
    case "not_found":
      throw ApiError.notFound("Payment not found.");
    case "amount_mismatch":
      throw amountMismatchError();
    case "invalid_transition":
      throw invalidPaymentTransitionError(
        "Payment status transition is not allowed.",
      );
  }
}
