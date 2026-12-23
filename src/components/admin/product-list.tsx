"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ProductStatusBadge } from "@/components/admin/product-status-badge";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  ApiClientError,
  apiCollectionRequest,
  apiRequestNoContent,
} from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import type { CategoryDto } from "@/lib/categories/service";
import { formatDateTime, formatIdr } from "@/lib/format";
import type { ProductSummaryDto } from "@/lib/products/service";

const PAGE_SIZE = 20;

type StatusFilter = "" | "draft" | "active" | "archived";

function parseStatus(value: string | null): StatusFilter {
  return value === "draft" || value === "active" || value === "archived"
    ? value
    : "";
}

function parsePage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) {
    return 1;
  }

  const parsed = Number(value);
  return parsed >= 1 ? parsed : 1;
}

function ProductListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-4">
      <span className="sr-only">Loading products...</span>
      {[0, 1, 2, 3, 4].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-3"
        >
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export function ProductList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get("q")?.trim() ?? "";
  const status = parseStatus(searchParams.get("status"));
  const category = searchParams.get("category") ?? "";
  const page = parsePage(searchParams.get("page"));

  const [products, setProducts] = useState<ProductSummaryDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [archiveTarget, setArchiveTarget] =
    useState<ProductSummaryDto | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const result = await apiCollectionRequest<CategoryDto>(
          "/api/v1/admin/categories?limit=100",
        );

        if (active) {
          setCategories(result.data);
          setCategoriesError(null);
        }
      } catch {
        if (active) {
          setCategoriesError("Categories could not be loaded for filtering.");
        }
      }
    }

    void loadCategories();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadProducts() {
      setIsLoading(true);
      setError(null);

      const query = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (q) {
        query.set("q", q);
      }

      if (status) {
        query.set("status", status);
      }

      if (category) {
        query.set("category", category);
      }

      try {
        const result = await apiCollectionRequest<ProductSummaryDto>(
          `/api/v1/admin/products?${query.toString()}`,
          { signal: controller.signal },
        );

        if (!active) {
          return;
        }

        setProducts(result.data);
        setPagination(result.pagination);
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setProducts([]);
        setPagination(null);
        setError(
          caughtError instanceof ApiClientError
            ? caughtError.message
            : "Unable to load products right now. Please try again.",
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      active = false;
      controller.abort();
    };
  }, [q, status, category, page, reloadKey]);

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
    setFeedback(null);
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const value = String(formData.get("q") ?? "").trim();
    updateParams({ q: value || null, page: null });
  }

  async function handleArchive(): Promise<void> {
    if (!archiveTarget || isArchiving) {
      return;
    }

    setIsArchiving(true);

    try {
      await apiRequestNoContent(`/api/v1/products/${archiveTarget.id}`, {
        method: "DELETE",
      });
      setArchiveTarget(null);
      setFeedback(`"${archiveTarget.name}" was archived.`);
      setReloadKey((current) => current + 1);
    } catch (caughtError) {
      setArchiveTarget(null);
      setError(
        caughtError instanceof ApiClientError
          ? caughtError.message
          : "Unable to archive the product right now. Please try again.",
      );
    } finally {
      setIsArchiving(false);
    }
  }

  const hasFilters = Boolean(q || status || category);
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
          aria-label="Product filters"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_220px_auto]"
        >
          <TextField
            id="product-search"
            name="q"
            type="search"
            label="Search products"
            placeholder="Search by product name"
            defaultValue={q}
          />
          <SelectField
            id="product-status-filter"
            name="status"
            label="Status"
            value={status || "all"}
            options={[
              { value: "all", label: "All statuses" },
              { value: "draft", label: "Draft" },
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ]}
            onValueChange={(value) =>
              updateParams({
                status: value === "all" ? null : value,
                page: null,
              })
            }
          />
          <SelectField
            id="product-category-filter"
            name="category"
            label="Category"
            value={category || "all"}
            options={[
              { value: "all", label: "All categories" },
              ...categories.map((item) => ({
                value: item.slug,
                label: `${item.name}${item.isActive ? "" : " (inactive)"}`,
              })),
            ]}
            onValueChange={(value) =>
              updateParams({
                category: value === "all" ? null : value,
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
        {categoriesError ? (
          <p role="status" className="mt-3 text-sm text-destructive">
            {categoriesError}
          </p>
        ) : null}
      </div>

      {feedback ? <FeedbackAlert tone="success">{feedback}</FeedbackAlert> : null}

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Product catalog
            </h2>
            {pagination && !isLoading ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {pagination.total}{" "}
                {pagination.total === 1 ? "product" : "products"}
              </p>
            ) : null}
          </div>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                updateParams({
                  q: null,
                  status: null,
                  category: null,
                  page: null,
                })
              }
            >
              Clear filters
            </Button>
          ) : null}
        </div>

        {isLoading ? (
          <ProductListSkeleton />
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
        ) : products.length === 0 ? (
          emptyPage ? (
            <EmptyState
              title="This page has no products"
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
              title="No products match these filters"
              description="Try a different search term, status, or category."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updateParams({
                      q: null,
                      status: null,
                      category: null,
                      page: null,
                    })
                  }
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No products yet"
              description="Create your first product to start building the catalog."
              action={
                <Button asChild size="sm">
                  <Link href="/admin/products/new">New product</Link>
                </Button>
              }
            />
          )
        ) : (
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead scope="col" className="px-4 py-3">
                  Product
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Category
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Base price
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Status
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Updated
                </TableHead>
                <TableHead scope="col" className="px-4 py-3 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          className="h-5 w-5"
                        >
                          <rect x="3" y="4" width="18" height="16" rx="2" />
                          <circle cx="8.5" cy="9.5" r="1.5" />
                          <path d="m21 15-5-5-7 7-3-3-3 3" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">
                          {product.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {product.slug}
                        </p>
                      </div>
                      <span className="sr-only">No product image</span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-foreground">
                    {product.category.name}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-foreground">
                    {formatIdr(product.basePrice)}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <ProductStatusBadge status={product.status} />
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">
                    {formatDateTime(product.updatedAt)}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/products/${product.id}/edit`}>
                          Edit
                        </Link>
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setArchiveTarget(product)}
                        disabled={product.status === "archived" || isArchiving}
                      >
                        Archive
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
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

      <ConfirmDialog
        open={archiveTarget !== null}
        title="Archive product?"
        description={
          archiveTarget
            ? `"${archiveTarget.name}" will be hidden from public catalog listings. Existing data and variants are kept for records. You can change its status back to active later.`
            : ""
        }
        confirmLabel="Archive product"
        isPending={isArchiving}
        onConfirm={() => {
          void handleArchive();
        }}
        onCancel={() => {
          if (!isArchiving) {
            setArchiveTarget(null);
          }
        }}
      />
    </div>
  );
}
