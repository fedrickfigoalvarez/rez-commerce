"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { OrderReceiptDocument } from "@/components/account/order-receipt-document";
import { Button } from "@/components/ui/shadcn/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import type { OrderDto } from "@/lib/orders/service";
import { buildOrderReceipt } from "@/lib/orders/receipt";

type ReceiptLoadState = "loading" | "loaded" | "not-found" | "error";

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function ReceiptSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading receipt...</span>
      <div
        aria-hidden="true"
        className="mx-auto max-w-3xl space-y-4 rounded-xl border border-border bg-card p-6 sm:p-10"
      >
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-28 w-full" />
        <Skeleton className="ml-auto h-24 w-full max-w-sm" />
      </div>
    </div>
  );
}

export function OrderReceipt({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loadState, setLoadState] = useState<ReceiptLoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadOrder() {
      setLoadState("loading");
      setError(null);

      try {
        const result = await apiRequest<OrderDto>(
          `/api/v1/orders/${encodeURIComponent(orderId)}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!active) {
          return;
        }

        setOrder(result);
        setLoadState("loaded");
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        if (
          caughtError instanceof ApiClientError &&
          caughtError.code === "NOT_FOUND"
        ) {
          setOrder(null);
          setLoadState("not-found");
          return;
        }

        setLoadState("error");
        setError(
          getReadableError(
            caughtError,
            "Unable to load this receipt right now. Please try again.",
          ),
        );
      }
    }

    void loadOrder();

    return () => {
      active = false;
      controller.abort();
    };
  }, [orderId, reloadKey]);

  const backButton = (
    <Button
      asChild
      variant="outline"
      className="min-h-11 rounded-sm bg-card px-4 print:hidden"
    >
      <Link href={`/account/orders/${encodeURIComponent(orderId)}`}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to order
      </Link>
    </Button>
  );

  if (loadState === "loading") {
    return (
      <div className="space-y-4">
        {backButton}
        <ReceiptSkeleton />
      </div>
    );
  }

  if (loadState === "not-found") {
    return (
      <div className="space-y-4">
        {backButton}
        <EmptyState
          title="Receipt not found"
          description="This order does not exist or is not available on your account."
          action={
            <Button asChild className="min-h-11 rounded-sm px-5">
              <Link href="/account/orders">View your orders</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (loadState === "error" || !order) {
    return (
      <div className="space-y-4">
        {backButton}
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <FeedbackAlert tone="error">
            {error ?? "Unable to load this receipt right now. Please try again."}
          </FeedbackAlert>
          <Button
            type="button"
            variant="outline"
            onClick={() => setReloadKey((current) => current + 1)}
            className="min-h-11 rounded-sm bg-card px-4"
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const receiptResult = buildOrderReceipt(order);

  if (receiptResult.status === "unpaid") {
    return (
      <div className="space-y-4">
        {backButton}
        <EmptyState
          title="Receipt not available"
          description="A printable receipt is available only for paid orders. This order's payment status is not paid."
          action={
            <Button asChild className="min-h-11 rounded-sm px-5">
              <Link href={`/account/orders/${encodeURIComponent(order.id)}`}>
                View order details
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {backButton}
        <Button
          type="button"
          onClick={() => window.print()}
          className="min-h-11 rounded-sm px-5"
        >
          <Printer className="size-4" aria-hidden="true" />
          Print / Save as PDF
        </Button>
      </div>

      <OrderReceiptDocument receipt={receiptResult.receipt} />
    </div>
  );
}
