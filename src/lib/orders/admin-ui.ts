import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import { getAllowedAdminOrderStatusTransition } from "@/lib/orders/rules";

export const ADMIN_ORDER_PAGE_SIZE = 20;
export const ADMIN_ORDER_SEARCH_MAX_LENGTH = 100;

const orderStatusValues = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const satisfies readonly OrderStatus[];

const paymentStatusValues = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const satisfies readonly PaymentStatus[];

export type AdminOrderStatusFilter = OrderStatus | "";
export type AdminOrderPaymentStatusFilter = PaymentStatus | "";

export type AdminOrderListParams = {
  page: number;
  q: string;
  status: AdminOrderStatusFilter;
  paymentStatus: AdminOrderPaymentStatusFilter;
};

export type AdminOrderStatusAction = {
  nextStatus: OrderStatus;
  label: string;
  confirmTitle: string;
  confirmDescription: string;
  successMessage: string;
};

type SearchParamReader = {
  get(name: string): string | null;
};

function isOrderStatus(value: string): value is OrderStatus {
  return orderStatusValues.includes(value as OrderStatus);
}

function isPaymentStatus(value: string): value is PaymentStatus {
  return paymentStatusValues.includes(value as PaymentStatus);
}

function parsePage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) {
    return 1;
  }

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function parseAdminOrderListParams(
  searchParams: SearchParamReader,
): AdminOrderListParams {
  const q = (searchParams.get("q") ?? "")
    .trim()
    .slice(0, ADMIN_ORDER_SEARCH_MAX_LENGTH);
  const statusValue = searchParams.get("status") ?? "";
  const paymentStatusValue = searchParams.get("paymentStatus") ?? "";

  return {
    page: parsePage(searchParams.get("page")),
    q,
    status: isOrderStatus(statusValue) ? statusValue : "",
    paymentStatus: isPaymentStatus(paymentStatusValue)
      ? paymentStatusValue
      : "",
  };
}

export function buildAdminOrderListQuery(
  params: AdminOrderListParams,
): string {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(ADMIN_ORDER_PAGE_SIZE),
  });

  if (params.q) {
    query.set("q", params.q);
  }

  if (params.status) {
    query.set("status", params.status);
  }

  if (params.paymentStatus) {
    query.set("paymentStatus", params.paymentStatus);
  }

  return query.toString();
}

export function getAdminOrderStatusAction(
  status: OrderStatus,
): AdminOrderStatusAction | null {
  const nextStatus = getAllowedAdminOrderStatusTransition(status);

  if (nextStatus === "shipped") {
    return {
      nextStatus,
      label: "Mark as shipped",
      confirmTitle: "Mark order as shipped?",
      confirmDescription:
        "This updates the fulfillment status from processing to shipped. The customer will see the new status immediately.",
      successMessage: "Order marked as shipped.",
    };
  }

  if (nextStatus === "delivered") {
    return {
      nextStatus,
      label: "Mark as delivered",
      confirmTitle: "Mark order as delivered?",
      confirmDescription:
        "This updates the fulfillment status from shipped to delivered. Delivered is a final status and cannot be changed.",
      successMessage: "Order marked as delivered.",
    };
  }

  return null;
}

export function getAdminOrderStatusNote(status: OrderStatus): string {
  switch (status) {
    case "pending":
      return "This order is awaiting payment confirmation. Fulfillment controls appear once payment is verified.";
    case "processing":
      return "This paid order is ready for fulfillment.";
    case "shipped":
      return "This order is on its way to the customer.";
    case "delivered":
      return "This order has been delivered. No further fulfillment changes are available.";
    case "cancelled":
      return "This order was cancelled. No further fulfillment changes are available.";
  }
}
