"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CircleHelp,
  Clock3,
  Loader2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import type { OrderPaymentStatusDto } from "@/lib/payments/status-service";

type StatusLoadState = "loading" | "loaded" | "error" | "unauthenticated";

export function PaymentResultPage({ orderId }: { orderId: string }) {
  const [status, setStatus] = useState<OrderPaymentStatusDto | null>(null);
  const [loadState, setLoadState] = useState<StatusLoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshStatus = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const currentStatus = await apiRequest<OrderPaymentStatusDto>(
          `/api/v1/orders/${encodeURIComponent(orderId)}/payment-status`,
          { cache: "no-store", signal },
        );
        if (signal?.aborted) return;
        setStatus(currentStatus);
        setLoadState("loaded");
        setError(null);
      } catch (caughtError) {
        if (signal?.aborted) return;
        setLoadState(
          caughtError instanceof ApiClientError &&
            caughtError.code === "UNAUTHENTICATED"
            ? "unauthenticated"
            : "error",
        );
        setError(
          caughtError instanceof ApiClientError &&
            caughtError.code !== "UNAUTHENTICATED"
            ? caughtError.message
            : "Payment status could not be verified. Please try again.",
        );
      }
    },
    [orderId],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => void refreshStatus(controller.signal),
      0,
    );
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [refreshKey, refreshStatus]);

  useEffect(() => {
    if (loadState !== "loaded" || status?.paymentStatus !== "pending") return;
    const interval = window.setInterval(() => void refreshStatus(), 3000);
    return () => window.clearInterval(interval);
  }, [loadState, refreshStatus, status?.paymentStatus]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-border bg-card p-6 sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          DEMO · Midtrans Sandbox
        </p>
        {loadState === "loading" ? (
          <div role="status" className="mt-6 space-y-4">
            <span className="sr-only">Checking payment status…</span>
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : loadState === "error" || loadState === "unauthenticated" ? (
          <div className="mt-6 space-y-4">
            <h1 className="font-display text-3xl font-semibold">Status not verified</h1>
            <FeedbackAlert tone="error">{error}</FeedbackAlert>
            <Button type="button" onClick={() => setRefreshKey((key) => key + 1)}>
              Check again
            </Button>
          </div>
        ) : status?.paymentStatus === "paid" ? (
          <div className="mt-6">
            <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">
              Payment confirmed
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Server-confirmed payment status: <strong className="text-foreground">Paid</strong>.
              Your demo order is now processing. No real money was charged.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Order reference: {status.orderId}
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              <Button asChild className="min-h-11 rounded-sm px-5">
                <Link
                  href={`/account/orders/${encodeURIComponent(status.orderId)}/receipt`}
                >
                  View receipt
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 rounded-sm bg-card px-5"
              >
                <Link href="/products">Continue shopping</Link>
              </Button>
            </div>
          </div>
        ) : status?.paymentStatus === "failed" ? (
          <div className="mt-6">
            <XCircle className="size-12 text-destructive" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">
              Payment failed
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The server confirmed this Sandbox payment failed and cancelled the
              order. Reserved stock was released. Return to shopping to place a new
              order.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Order reference: {status.orderId}
            </p>
            <Button asChild className="mt-7 min-h-11 rounded-sm px-5">
              <Link href="/products">Return to shopping</Link>
            </Button>
          </div>
        ) : status?.paymentStatus === "pending" ? (
          <div className="mt-6">
            <Clock3 className="size-12 text-warning" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">
              Payment pending
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Server-confirmed status is still pending. Finish any required Sandbox
              payment steps, or check again shortly. Browser callbacks do not
              confirm payment.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Order reference: {status.orderId}
            </p>
            <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
              Checking for a server update…
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="mt-7 min-h-11 rounded-sm bg-card px-5"
            >
              <Loader2 className="size-4" aria-hidden="true" /> Check status
            </Button>
          </div>
        ) : (
          <div className="mt-6">
            <CircleHelp className="size-12 text-muted-foreground" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-semibold">
              Payment status unavailable
            </h1>
            <FeedbackAlert tone="error">
              Order payment information was not returned. Please check again.
            </FeedbackAlert>
            <Button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="mt-5"
            >
              Check again
            </Button>
          </div>
        )}
      </div>
      <p className="mt-5 text-center text-xs text-muted-foreground">
        DEMO only · This screen is not proof of payment.
      </p>
    </main>
  );
}
