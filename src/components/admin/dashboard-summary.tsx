"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarIcon } from "lucide-react";
import type { DateRange } from "react-day-picker";
import {
  OrderFulfillmentStatusBadge,
  PaymentStatusBadge,
} from "@/components/account/order-status-badge";
import { ProductStatusBadge } from "@/components/admin/product-status-badge";
import { Button } from "@/components/ui/shadcn/button";
import { Calendar } from "@/components/ui/shadcn/calendar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/shadcn/card";
import { Field, FieldLabel } from "@/components/ui/shadcn/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/shadcn/popover";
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
import { StatusBadge } from "@/components/ui/status-badge";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import {
  LOW_STOCK_LIST_LIMIT,
  LOW_STOCK_THRESHOLD,
  isValidDateOnly,
} from "@/lib/dashboard/rules";
import type { AdminDashboardDto } from "@/lib/dashboard/service";
import {
  buildDashboardQuery,
  dashboardDateRangeToPeriod,
  dashboardPeriodToDateRange,
  getDashboardPeriodLabel,
  isValidDashboardPeriod,
  parseDashboardPeriodParams,
  type DashboardPeriodParams,
} from "@/lib/dashboard/ui";
import { formatDateTime, formatIdr } from "@/lib/format";

type DashboardLoadState = "loading" | "loaded" | "error";

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading dashboard...</span>
      <div
        aria-hidden="true"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="space-y-3 rounded-xl border border-border bg-card p-5"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-40 max-w-full" />
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="space-y-3 rounded-xl border border-border bg-card p-5"
      >
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
      <div
        aria-hidden="true"
        className="space-y-3 rounded-xl border border-border bg-card p-5"
      >
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

type DashboardPeriodFilterProps = {
  period: DashboardPeriodParams;
  onUpdateParams(changes: Record<string, string | null>): void;
};

function DashboardPeriodFilter({
  period,
  onUpdateParams,
}: DashboardPeriodFilterProps) {
  const [periodError, setPeriodError] = useState<string | null>(null);
  const [draftPeriod, setDraftPeriod] =
    useState<DashboardPeriodParams>(period);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const draftRange = dashboardPeriodToDateRange(draftPeriod);

  function handlePeriodSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const from = draftPeriod.from.trim();
    const to = draftPeriod.to.trim();

    if (
      (from && !isValidDateOnly(from)) ||
      (to && !isValidDateOnly(to))
    ) {
      setPeriodError("Choose a valid start and end date.");
      return;
    }

    const nextPeriod: DashboardPeriodParams = { from, to };

    if (!isValidDashboardPeriod(nextPeriod)) {
      setPeriodError("End date must be on or after start date.");
      return;
    }

    setPeriodError(null);
    setIsCalendarOpen(false);
    onUpdateParams({ from: from || null, to: to || null });
  }

  function handleRangeSelect(range: DateRange | undefined): void {
    setDraftPeriod(dashboardDateRangeToPeriod(range));
    setPeriodError(null);
  }

  function clearPeriod(): void {
    setPeriodError(null);
    setIsCalendarOpen(false);
    setDraftPeriod({ from: "", to: "" });
    onUpdateParams({ from: null, to: null });
  }

  function restorePeriod(): void {
    setPeriodError(null);
    setIsCalendarOpen(false);
    setDraftPeriod(period);
  }

  const hasPeriod = Boolean(period.from || period.to);
  const hasDraftPeriod = Boolean(draftPeriod.from || draftPeriod.to);

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <form
        onSubmit={handlePeriodSubmit}
        aria-label="Dashboard period filter"
        className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <Field className="w-full sm:w-[300px]">
          <FieldLabel id="dashboard-date-range-label">Date range</FieldLabel>
          <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                id="dashboard-date-range"
                type="button"
                variant="outline"
                aria-labelledby="dashboard-date-range-label dashboard-date-range-value"
                aria-invalid={periodError ? true : undefined}
                aria-describedby={
                  periodError ? "dashboard-period-error" : undefined
                }
                className="h-10 w-full justify-start gap-2 bg-card px-3 text-left font-normal"
              >
                <CalendarIcon
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <span
                  id="dashboard-date-range-value"
                  className={
                    hasDraftPeriod ? "truncate" : "truncate text-muted-foreground"
                  }
                >
                  {hasDraftPeriod
                    ? getDashboardPeriodLabel(draftPeriod)
                    : "Select date range"}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              collisionPadding={12}
              className="w-auto p-0"
              onInteractOutside={(event) => {
                const target = event.target;

                if (
                  target instanceof Element &&
                  target.closest("[data-dashboard-period-action]")
                ) {
                  event.preventDefault();
                }
              }}
            >
              <Calendar
                mode="range"
                defaultMonth={draftRange.from ?? draftRange.to}
                selected={draftRange}
                onSelect={handleRangeSelect}
                numberOfMonths={1}
                fixedWeeks
                aria-label="Dashboard date range"
              />
            </PopoverContent>
          </Popover>
        </Field>
        <div
          className="flex flex-wrap items-center gap-2"
          data-dashboard-period-action=""
        >
          <Button type="submit" className="h-10">
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            disabled={!hasPeriod && !hasDraftPeriod && !periodError}
            onClick={hasPeriod ? clearPeriod : restorePeriod}
          >
            Clear
          </Button>
        </div>
      </form>
      <p className="mt-3 text-xs text-muted-foreground">
        Date filters apply to total orders and paid revenue. Catalog metrics,
        low-stock variants, and recent orders always reflect current records.
      </p>
      {periodError ? (
        <div id="dashboard-period-error" className="mt-3">
          <FeedbackAlert tone="error">{periodError}</FeedbackAlert>
        </div>
      ) : null}
    </div>
  );
}

export function DashboardSummary() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const period = parseDashboardPeriodParams(searchParams);

  const [data, setData] = useState<AdminDashboardDto | null>(null);
  const [loadState, setLoadState] = useState<DashboardLoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadDashboard() {
      setLoadState("loading");
      setError(null);

      const query = buildDashboardQuery({
        from: period.from,
        to: period.to,
      });

      try {
        const result = await apiRequest<AdminDashboardDto>(
          `/api/v1/admin/dashboard${query ? `?${query}` : ""}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!active) {
          return;
        }

        setData(result);
        setLoadState("loaded");
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setData(null);
        setLoadState("error");
        setError(
          getReadableError(
            caughtError,
            "Unable to load the dashboard right now. Please try again.",
          ),
        );
      }
    }

    void loadDashboard();

    return () => {
      active = false;
      controller.abort();
    };
  }, [period.from, period.to, reloadKey]);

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

  return (
    <div className="space-y-6">
      <DashboardPeriodFilter
        key={`${period.from}|${period.to}`}
        period={period}
        onUpdateParams={updateParams}
      />

      {loadState === "loading" ? (
        <DashboardSkeleton />
      ) : loadState === "error" || !data ? (
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <FeedbackAlert tone="error">
            {error ??
              "Unable to load the dashboard right now. Please try again."}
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
      ) : (
        <>
          <section
            aria-label="Dashboard summary metrics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Card size="sm">
              <CardHeader>
                <CardDescription>Total orders</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {data.metrics.totalOrders}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {data.period.from || data.period.to
                  ? `Orders placed in ${getDashboardPeriodLabel({
                      from: data.period.from ?? "",
                      to: data.period.to ?? "",
                    })}.`
                  : "Orders placed across all dates."}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardDescription>Paid revenue</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {formatIdr(data.metrics.paidRevenue)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Paid payments only; all other payment states are excluded.
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardDescription>Products</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {data.metrics.productCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                All products currently in the catalog.
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardDescription>Low-stock variants</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {data.metrics.lowStockVariantCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Active variants with {LOW_STOCK_THRESHOLD} or fewer units left.
              </CardContent>
            </Card>
          </section>

          <section
            aria-labelledby="dashboard-recent-orders-title"
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
              <div>
                <h2
                  id="dashboard-recent-orders-title"
                  className="text-sm font-semibold text-foreground"
                >
                  Recent orders
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Latest orders across the store.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/orders">View all orders</Link>
              </Button>
            </div>

            {data.recentOrders.length === 0 ? (
              <EmptyState
                title="No orders yet"
                description="Orders appear here after customers complete checkout."
              />
            ) : (
              <Table className="min-w-[960px]">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead
                      scope="col"
                      className="w-[240px] min-w-[220px] px-4 py-3"
                    >
                      Order
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="min-w-[180px] px-4 py-3"
                    >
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
                  {data.recentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="w-[240px] min-w-[220px] whitespace-normal px-4 py-3">
                        <span className="break-all font-medium text-foreground">
                          {order.id}
                        </span>
                      </TableCell>
                      <TableCell className="min-w-[180px] px-4 py-3">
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
                        {order.paymentStatus ? (
                          <PaymentStatusBadge status={order.paymentStatus} />
                        ) : (
                          <StatusBadge tone="neutral">No payment</StatusBadge>
                        )}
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
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          <section
            aria-labelledby="dashboard-low-stock-title"
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
              <div>
                <h2
                  id="dashboard-low-stock-title"
                  className="text-sm font-semibold text-foreground"
                >
                  Low-stock variants
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Active variants with {LOW_STOCK_THRESHOLD} or fewer units,
                  lowest stock first. Showing up to {LOW_STOCK_LIST_LIMIT}.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/products">Manage products</Link>
              </Button>
            </div>

            {data.lowStockVariants.length === 0 ? (
              <EmptyState
                title="No low-stock variants"
                description="Active variants are currently above the low-stock threshold."
              />
            ) : (
              <ul className="divide-y divide-border">
                {data.lowStockVariants.map((variant) => (
                  <li
                    key={variant.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/products/${encodeURIComponent(variant.productId)}/edit`}
                          className="rounded-sm font-semibold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-primary/50"
                        >
                          {variant.productName}
                        </Link>
                        <ProductStatusBadge
                          status={variant.productStatus}
                        />
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {variant.colorName} · Size {variant.size}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        SKU {variant.sku}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        variant.stockQuantity === 0 ? "danger" : "warning"
                      }
                    >
                      {variant.stockQuantity === 0
                        ? "Out of stock"
                        : `${variant.stockQuantity} left`}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
