import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import {
  StatusBadge,
  type StatusBadgeTone,
} from "@/components/ui/status-badge";

type StatusPresentation = {
  label: string;
  tone: StatusBadgeTone;
};

const orderStatusPresentation = {
  pending: { label: "Pending", tone: "warning" },
  processing: { label: "Processing", tone: "accent" },
  shipped: { label: "Shipped", tone: "accent" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
} as const satisfies Record<OrderStatus, StatusPresentation>;

const paymentStatusPresentation = {
  pending: { label: "Pending", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
} as const satisfies Record<PaymentStatus, StatusPresentation>;

export function OrderFulfillmentStatusBadge({
  status,
}: {
  status: OrderStatus;
}) {
  const presentation = orderStatusPresentation[status];

  return (
    <StatusBadge tone={presentation.tone}>{presentation.label}</StatusBadge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const presentation = paymentStatusPresentation[status];

  return (
    <StatusBadge tone={presentation.tone}>{presentation.label}</StatusBadge>
  );
}
