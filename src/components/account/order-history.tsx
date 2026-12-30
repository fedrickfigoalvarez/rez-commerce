"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  OrderFulfillmentStatusBadge,
  PaymentStatusBadge,
} from "@/components/account/order-status-badge";
import { Button } from "@/components/ui/shadcn/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError, apiCollectionRequest } from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import type { OrderDto } from "@/lib/orders/service";
import { formatDateTime, formatIdr } from "@/lib/format";

const PAGE_SIZE = 20;

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function OrderHistorySkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Loading orders...</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-3 rounded-xl border border-border bg-card p-5"
        >
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-5 w-64 max-w-full" />
          <Skeleton className="h-4 w-40" />
        </div>
      ))}
    </div>
  );
}

export function OrderHistory() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadOrders() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await apiCollectionRequest<OrderDto>(
          `/api/v1/orders?page=${page}&limit=${PAGE_SIZE}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!active) {
          return;
        }

        setOrders(result.data);
        setPagination(result.pagination);
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setOrders([]);
        setPagination(null);
        setLoadError(
          getReadableError(
            caughtError,
            "Unable to load your orders right now. Please try again.",
          ),
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadOrders();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, reloadKey]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Order history
        </h2>
        {pagination && !isLoading ? (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {pagination.total} {pagination.total === 1 ? "order" : "orders"}
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <OrderHistorySkeleton />
      ) : loadError ? (
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <FeedbackAlert tone="error">{loadError}</FeedbackAlert>
          <Button
            type="button"
            variant="outline"
            onClick={() => setReloadKey((current) => current + 1)}
            className="min-h-11 rounded-sm bg-card px-4"
          >
            Try again
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="When you place an order, it will appear here with its payment and fulfillment status."
          action={
            <Button asChild className="min-h-11 rounded-sm px-5">
              <Link href="/products">Browse products</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => {
            const itemCount = order.items.reduce(
              (total, item) => total + item.quantity,
              0,
            );

            return (
              <li
                key={order.id}
                className="rounded-xl border border-border bg-card"
              >
                <Link
                  href={`/account/orders/${encodeURIComponent(order.id)}`}
                  className="block rounded-xl p-5 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-primary/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        Order reference
                      </p>
                      <p className="mt-1 break-all text-sm font-semibold text-foreground sm:text-base">
                        {order.id}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Placed {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <p className="shrink-0 text-base font-semibold text-foreground">
                      {formatIdr(order.total)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Payment
                      </span>
                      <PaymentStatusBadge status={order.payment.status} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Fulfillment
                      </span>
                      <OrderFulfillmentStatusBadge status={order.status} />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {itemCount} {itemCount === 1 ? "item" : "items"}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
                      View details
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {!isLoading && !loadError && pagination && pagination.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="min-h-10 rounded-sm bg-card px-3"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="min-h-10 rounded-sm bg-card px-3"
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
