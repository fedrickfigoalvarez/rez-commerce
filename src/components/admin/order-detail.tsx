"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  OrderFulfillmentStatusBadge,
  PaymentStatusBadge,
} from "@/components/account/order-status-badge";
import { OrderStatusControl } from "@/components/admin/order-status-control";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import type { AdminOrderDto } from "@/lib/orders/admin-service";
import { formatDateTime, formatIdr } from "@/lib/format";

type OrderLoadState = "loading" | "loaded" | "not-found" | "error";

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function OrderDetailSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading order details...</span>
      <div
        aria-hidden="true"
        className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6"
      >
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-5 w-72 max-w-full" />
        <Skeleton className="h-4 w-44" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
      <div
        aria-hidden="true"
        className="space-y-3 rounded-xl border border-border bg-card p-5 sm:p-6"
      >
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </div>
  );
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<AdminOrderDto | null>(null);
  const [loadState, setLoadState] = useState<OrderLoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadOrder() {
      setError(null);
      setLoadState((current) => (current === "loaded" ? current : "loading"));

      try {
        const result = await apiRequest<AdminOrderDto>(
          `/api/v1/admin/orders/${encodeURIComponent(orderId)}`,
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
            "Unable to load this order right now. Please try again.",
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
      className="min-h-11 rounded-sm bg-card px-4"
    >
      <Link href="/admin/orders">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to orders
      </Link>
    </Button>
  );

  if (loadState === "loading") {
    return (
      <div className="space-y-4">
        {backButton}
        <OrderDetailSkeleton />
      </div>
    );
  }

  if (loadState === "not-found") {
    return (
      <div className="space-y-4">
        {backButton}
        <EmptyState
          title="Order not found"
          description="This order does not exist or is no longer available."
          action={
            <Button asChild className="min-h-11 rounded-sm px-5">
              <Link href="/admin/orders">View all orders</Link>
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
            {error ?? "Unable to load this order right now. Please try again."}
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

  const itemCount = order.items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  function refreshOrder(): void {
    setReloadKey((current) => current + 1);
  }

  return (
    <div className="space-y-4">
      {backButton}

      <article className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Order reference
            </p>
            <p className="mt-1 break-all text-base font-semibold text-foreground">
              {order.id}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Placed {formatDateTime(order.createdAt)}
            </p>
            <p className="text-sm text-muted-foreground">
              Last updated {formatDateTime(order.updatedAt)}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Payment status
              </p>
              <div className="mt-1.5">
                <PaymentStatusBadge status={order.payment.status} />
              </div>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Fulfillment status
              </p>
              <div className="mt-1.5">
                <OrderFulfillmentStatusBadge status={order.status} />
              </div>
            </div>
          </div>
        </div>
      </article>

      <div className="grid gap-4 md:grid-cols-2">
        <section
          aria-labelledby="admin-order-customer-title"
          className="rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <h2
            id="admin-order-customer-title"
            className="text-base font-semibold text-foreground"
          >
            Customer
          </h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Name
              </dt>
              <dd className="mt-1 font-semibold text-foreground">
                {order.customer.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Email
              </dt>
              <dd className="mt-1 break-all text-foreground">
                <a
                  href={`mailto:${order.customer.email}`}
                  className="rounded-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-primary/50"
                >
                  {order.customer.email}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="admin-order-shipping-title"
          className="rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <h2
            id="admin-order-shipping-title"
            className="text-base font-semibold text-foreground"
          >
            Shipping address
          </h2>
          <address className="mt-3 text-sm not-italic leading-relaxed text-foreground">
            <span className="block font-semibold">
              {order.shipping.recipientName}
            </span>
            <span className="block text-muted-foreground">
              {order.shipping.phoneNumber}
            </span>
            <span className="mt-2 block">{order.shipping.addressLine}</span>
            <span className="block">
              {order.shipping.city}, {order.shipping.province}{" "}
              {order.shipping.postalCode}
            </span>
          </address>
          {order.shipping.notes ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Note: {order.shipping.notes}
            </p>
          ) : null}
        </section>
      </div>

      <OrderStatusControl
        orderId={order.id}
        status={order.status}
        onOrderUpdated={setOrder}
        onRequireRefresh={refreshOrder}
      />

      <section
        aria-labelledby="admin-order-payment-title"
        className="rounded-xl border border-border bg-card p-5 sm:p-6"
      >
        <h2
          id="admin-order-payment-title"
          className="text-base font-semibold text-foreground"
        >
          Payment and totals
        </h2>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Payment</h3>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex flex-wrap justify-between gap-3">
                <dt className="text-muted-foreground">Payment reference</dt>
                <dd className="break-all font-medium text-foreground">
                  {order.payment.id}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-3">
                <dt className="text-muted-foreground">Payment status</dt>
                <dd>
                  <PaymentStatusBadge status={order.payment.status} />
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-3">
                <dt className="text-muted-foreground">Amount</dt>
                <dd className="font-semibold text-foreground">
                  {formatIdr(order.payment.amount)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Payment status is confirmed by the server through verified
              payment notifications and cannot be changed manually.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Order totals
            </h3>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-semibold">{formatIdr(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd className="font-semibold">
                  {formatIdr(order.shippingFee)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3 text-base">
                <dt className="font-semibold">Total</dt>
                <dd className="font-semibold">{formatIdr(order.total)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="admin-order-items-title"
        className="rounded-xl border border-border bg-card"
      >
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 id="admin-order-items-title" className="text-base font-semibold">
            Items ({itemCount})
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Purchase-time product and price details from this order.
          </p>
        </div>
        <ul className="divide-y divide-border">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 sm:px-6"
            >
              <div className="min-w-0">
                <p className="font-semibold text-foreground">
                  {item.productName}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.colorName} · Size {item.size}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  SKU {item.sku}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {formatIdr(item.unitPrice)} × {item.quantity}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-foreground">
                {formatIdr(item.lineTotal)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
