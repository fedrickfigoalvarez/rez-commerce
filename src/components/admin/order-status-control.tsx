"use client";

import { useState } from "react";
import type { OrderStatus } from "@/generated/prisma/client";
import { OrderFulfillmentStatusBadge } from "@/components/account/order-status-badge";
import { Button } from "@/components/ui/shadcn/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import type { AdminOrderDto } from "@/lib/orders/admin-service";
import {
  getAdminOrderStatusAction,
  getAdminOrderStatusNote,
  type AdminOrderStatusAction,
} from "@/lib/orders/admin-ui";

type OrderStatusControlProps = {
  orderId: string;
  status: OrderStatus;
  onOrderUpdated: (order: AdminOrderDto) => void;
  onRequireRefresh: () => void;
};

function getUpdateErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }

  return "Unable to update the order status right now. Please try again.";
}

export function OrderStatusControl({
  orderId,
  status,
  onOrderUpdated,
  onRequireRefresh,
}: OrderStatusControlProps) {
  const [pendingAction, setPendingAction] =
    useState<AdminOrderStatusAction | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const action = getAdminOrderStatusAction(status);
  const note = getAdminOrderStatusNote(status);

  function startAction(nextAction: AdminOrderStatusAction): void {
    setError(null);
    setSuccessMessage(null);
    setPendingAction(nextAction);
  }

  async function handleConfirm(): Promise<void> {
    if (!pendingAction || isUpdating) {
      return;
    }

    const actionToApply = pendingAction;

    setIsUpdating(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const updated = await apiRequest<AdminOrderDto>(
        `/api/v1/admin/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: actionToApply.nextStatus }),
        },
      );

      setPendingAction(null);
      onOrderUpdated(updated);
      setSuccessMessage(actionToApply.successMessage);
    } catch (caughtError) {
      setPendingAction(null);
      setError(getUpdateErrorMessage(caughtError));

      if (
        caughtError instanceof ApiClientError &&
        (caughtError.code === "INVALID_STATUS_TRANSITION" ||
          caughtError.code === "NOT_FOUND")
      ) {
        onRequireRefresh();
      }
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <section
      aria-labelledby="admin-order-status-title"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="admin-order-status-title"
            className="text-base font-semibold text-foreground"
          >
            Fulfillment status
          </h2>
          <div className="mt-2">
            <OrderFulfillmentStatusBadge status={status} />
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {note}
          </p>
        </div>
        {action ? (
          <Button
            type="button"
            onClick={() => startAction(action)}
            disabled={isUpdating}
          >
            {action.label}
          </Button>
        ) : null}
      </div>

      {successMessage ? (
        <div className="mt-4">
          <FeedbackAlert tone="success">{successMessage}</FeedbackAlert>
        </div>
      ) : null}

      {error ? (
        <div className="mt-4">
          <FeedbackAlert tone="error">{error}</FeedbackAlert>
        </div>
      ) : null}

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction?.confirmTitle ?? ""}
        description={pendingAction?.confirmDescription ?? ""}
        confirmLabel={pendingAction?.label ?? "Update status"}
        confirmVariant="default"
        isPending={isUpdating}
        onConfirm={() => {
          void handleConfirm();
        }}
        onCancel={() => {
          if (!isUpdating) {
            setPendingAction(null);
          }
        }}
      />
    </section>
  );
}
