"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  OrderFulfillmentStatusBadge,
  PaymentStatusBadge,
} from "@/components/account/order-status-badge";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/shadcn/table";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { ApiClientError, apiCollectionRequest } from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import {
  ADMIN_ORDER_SEARCH_MAX_LENGTH,
  buildAdminOrderListQuery,
  parseAdminOrderListParams,
} from "@/lib/orders/admin-ui";
import type { AdminOrderDto } from "@/lib/orders/admin-service";
import { formatDateTime, formatIdr } from "@/lib/format";

const orderStatusOptions = [
  { value: "all", label: "All fulfillment statuses" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const paymentStatusOptions = [
  { value: "all", label: "All payment statuses" },
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function OrderListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-4">
      <span className="sr-only">Loading orders...</span>
      {[0, 1, 2, 3, 4].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-3"
        >
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export function OrderList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { page, q, status, paymentStatus } =
    parseAdminOrderListParams(searchParams);

  const [orders, setOrders] = useState<AdminOrderDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadOrders() {
      setIsLoading(true);
      setError(null);

      const query = buildAdminOrderListQuery({
        page,
        q,
        status,
        paymentStatus,
      });

      try {
        const result = await apiCollectionRequest<AdminOrderDto>(
          `/api/v1/admin/orders?${query}`,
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
        setError(
          getReadableError(
            caughtError,
            "Unable to load orders right now. Please try again.",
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
  }, [page, q, status, paymentStatus, reloadKey]);

  function updateParams(changes: Record<string, string | null>): void {
    const next = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }

    const queryString = next.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
      scroll: false,
    });
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const value = String(formData.get("q") ?? "")
      .trim()
      .slice(0, ADMIN_ORDER_SEARCH_MAX_LENGTH);
    updateParams({ q: value || null, page: null });
  }

  function clearFilters(): void {
    updateParams({
      q: null,
      status: null,
      paymentStatus: null,
      page: null,
    });
  }

  const hasFilters = Boolean(q || status || paymentStatus);
  const emptyPage =
    pagination !== null &&
    pagination.total > 0 &&
    pagination.totalPages > 0 &&
    page > pagination.totalPages;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <form
          key={q}
          onSubmit={handleSearchSubmit}
          aria-label="Order filters"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_200px_auto]"
        >
          <TextField
            id="order-search"
            name="q"
            type="search"
            label="Search orders"
            placeholder="Order id, customer, or phone"
            defaultValue={q}
            maxLength={ADMIN_ORDER_SEARCH_MAX_LENGTH}
          />
          <SelectField
            id="order-status-filter"
            name="status"
            label="Fulfillment status"
            value={status || "all"}
            options={orderStatusOptions}
            onValueChange={(value) =>
              updateParams({
                status: value === "all" ? null : value,
                page: null,
              })
            }
          />
          <SelectField
            id="order-payment-status-filter"
            name="paymentStatus"
            label="Payment status"
            value={paymentStatus || "all"}
            options={paymentStatusOptions}
            onValueChange={(value) =>
              updateParams({
                paymentStatus: value === "all" ? null : value,
                page: null,
              })
            }
          />
          <div className="flex items-end">
            <Button type="submit" className="h-10 w-full lg:w-auto">
              Search
            </Button>
          </div>
        </form>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Orders</h2>
            {pagination && !isLoading ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {pagination.total}{" "}
                {pagination.total === 1 ? "order" : "orders"}
              </p>
            ) : null}
          </div>
          {hasFilters ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
        </div>

        {isLoading ? (
          <OrderListSkeleton />
        ) : error ? (
          <div className="space-y-3 p-4">
            <FeedbackAlert tone="error">{error}</FeedbackAlert>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReloadKey((current) => current + 1)}
            >
              Try again
            </Button>
          </div>
        ) : orders.length === 0 ? (
          emptyPage ? (
            <EmptyState
              title="This page has no orders"
              description="There are fewer pages than the requested page number."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updateParams({
                      page: pagination ? String(pagination.totalPages) : null,
                    })
                  }
                >
                  Go to last page
                </Button>
              }
            />
          ) : hasFilters ? (
            <EmptyState
              title="No orders match these filters"
              description="Try a different search term, fulfillment status, or payment status."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No orders yet"
              description="Orders appear here after customers complete checkout."
            />
          )
        ) : (
          <Table className="min-w-[960px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead scope="col" className="px-4 py-3">
                  Order
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Customer
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Date
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Total
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Payment
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Fulfillment
                </TableHead>
                <TableHead scope="col" className="px-4 py-3 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => {
                const itemCount = order.items.reduce(
                  (total, item) => total + item.quantity,
                  0,
                );

                return (
                  <TableRow key={order.id}>
                    <TableCell className="px-4 py-3">
                      <div className="max-w-[260px]">
                        <p className="break-all font-medium text-foreground">
                          {order.id}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {itemCount} {itemCount === 1 ? "item" : "items"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="max-w-[220px]">
                        <p className="truncate font-medium text-foreground">
                          {order.customer.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {order.customer.email}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-muted-foreground">
                      {formatDateTime(order.createdAt)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-foreground">
                      {formatIdr(order.total)}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <PaymentStatusBadge status={order.payment.status} />
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <OrderFulfillmentStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex justify-end">
                        <Button variant="outline" size="sm" asChild>
                          <Link
                            href={`/admin/orders/${encodeURIComponent(order.id)}`}
                          >
                            View
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {!isLoading && !error && pagination && pagination.totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() =>
                  updateParams({ page: String(pagination.page - 1) })
                }
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  updateParams({ page: String(pagination.page + 1) })
                }
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
