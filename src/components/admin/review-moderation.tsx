"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Star } from "lucide-react";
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
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";
import {
  ApiClientError,
  apiCollectionRequest,
  apiRequest,
} from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import { formatDateTime } from "@/lib/format";
import type { AdminReviewDto } from "@/lib/reviews/service";

const PAGE_SIZE = 20;
const SEARCH_MAX_LENGTH = 100;

type StatusFilter = "all" | "published" | "hidden";
type Feedback = {
  tone: "success" | "error";
  message: string;
};

const statusOptions = [
  { value: "all", label: "All statuses" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
];

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function ReviewListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-4">
      <span className="sr-only">Loading reviews...</span>
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-3"
        >
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${rating} out of 5 stars`}
    >
      <span aria-hidden="true" className="inline-flex gap-0.5 text-primary">
        {[1, 2, 3, 4, 5].map((value) => (
          <Star
            key={value}
            className={`size-3.5 ${value <= rating ? "fill-current" : ""}`}
          />
        ))}
      </span>
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        {rating}/5
      </span>
    </span>
  );
}

export function ReviewModeration() {
  const [reviews, setReviews] = useState<AdminReviewDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadReviews() {
      setIsLoading(true);
      setLoadError(null);

      const query = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (q) {
        query.set("q", q);
      }

      if (status !== "all") {
        query.set("status", status);
      }

      try {
        const result = await apiCollectionRequest<AdminReviewDto>(
          `/api/v1/admin/reviews?${query.toString()}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!active) {
          return;
        }

        setReviews(result.data);
        setPagination(result.pagination);
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setReviews([]);
        setPagination(null);
        setLoadError(
          getReadableError(
            caughtError,
            "Unable to load reviews right now. Please try again.",
          ),
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadReviews();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, q, status, reloadKey]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setQ(searchInput.trim().slice(0, SEARCH_MAX_LENGTH));
    setPage(1);
    setReloadKey((current) => current + 1);
  }

  function handleStatusChange(value: string): void {
    setStatus(value as StatusFilter);
    setPage(1);
    setFeedback(null);
  }

  function clearFilters(): void {
    setSearchInput("");
    setQ("");
    setStatus("all");
    setPage(1);
    setFeedback(null);
  }

  async function handleModeration(
    review: AdminReviewDto,
    nextStatus: "published" | "hidden",
  ): Promise<void> {
    if (moderatingId) {
      return;
    }

    setModeratingId(review.id);
    setFeedback(null);

    try {
      await apiRequest<AdminReviewDto>(
        `/api/v1/admin/reviews/${encodeURIComponent(review.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      setFeedback({
        tone: "success",
        message:
          nextStatus === "hidden"
            ? "Review hidden from storefront."
            : "Review restored and published.",
      });

      const filteredOut = status !== "all" && status !== nextStatus;

      if (filteredOut && reviews.length === 1 && page > 1) {
        setPage((current) => Math.max(1, current - 1));
      } else {
        setReloadKey((current) => current + 1);
      }
    } catch (error) {
      setFeedback({
        tone: "error",
        message: getReadableError(
          error,
          "Unable to update this review right now. Please try again.",
        ),
      });
    } finally {
      setModeratingId(null);
    }
  }

  const hasFilters = Boolean(q || status !== "all");
  const emptyPage =
    pagination !== null &&
    pagination.total > 0 &&
    pagination.totalPages > 0 &&
    page > pagination.totalPages;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <form
          onSubmit={handleSearchSubmit}
          aria-label="Review filters"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_auto]"
        >
          <TextField
            id="review-search"
            name="q"
            type="search"
            label="Search reviews"
            placeholder="Product, customer, or content"
            value={searchInput}
            maxLength={SEARCH_MAX_LENGTH}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <SelectField
            id="review-status-filter"
            name="status"
            label="Status"
            value={status}
            options={statusOptions}
            onValueChange={handleStatusChange}
          />
          <div className="flex items-end">
            <Button type="submit" className="h-10 w-full lg:w-auto">
              Search
            </Button>
          </div>
        </form>
      </div>

      {feedback ? (
        <FeedbackAlert tone={feedback.tone}>{feedback.message}</FeedbackAlert>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Reviews</h2>
            {pagination && !isLoading ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {pagination.total}{" "}
                {pagination.total === 1 ? "review" : "reviews"}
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
          <ReviewListSkeleton />
        ) : loadError ? (
          <div className="space-y-3 p-4">
            <FeedbackAlert tone="error">{loadError}</FeedbackAlert>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((current) => current + 1)}
            >
              Try again
            </Button>
          </div>
        ) : reviews.length === 0 ? (
          emptyPage ? (
            <EmptyState
              title="This page has no reviews"
              description="There are fewer pages than the requested page number."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPage(pagination ? Math.max(1, pagination.totalPages) : 1)
                  }
                >
                  Go to last page
                </Button>
              }
            />
          ) : hasFilters ? (
            <EmptyState
              title="No reviews match these filters"
              description="Try a different search term or moderation status."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No reviews yet"
              description="Customer reviews appear here after eligible purchases are reviewed."
            />
          )
        ) : (
          <Table className="min-w-[1040px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead scope="col" className="px-4 py-3">
                  Product
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Customer
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Rating
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Review
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Status
                </TableHead>
                <TableHead scope="col" className="px-4 py-3">
                  Date
                </TableHead>
                <TableHead scope="col" className="px-4 py-3 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.map((review) => {
                const isModerating = moderatingId === review.id;

                return (
                  <TableRow key={review.id} className="align-top">
                    <TableCell className="px-4 py-3">
                      <div className="max-w-[220px]">
                        <p className="font-medium text-foreground">
                          {review.product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {review.product.slug}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="max-w-[220px]">
                        <p className="truncate font-medium text-foreground">
                          {review.customer.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {review.customer.email}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <RatingStars rating={review.rating} />
                    </TableCell>
                    <TableCell className="max-w-[340px] whitespace-normal px-4 py-3">
                      <p className="break-words text-sm text-foreground">
                        {review.content}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <StatusBadge
                        tone={
                          review.status === "published" ? "success" : "neutral"
                        }
                      >
                        {review.status === "published" ? "Published" : "Hidden"}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-muted-foreground">
                      {formatDateTime(review.createdAt)}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant={
                            review.status === "published"
                              ? "destructive"
                              : "outline"
                          }
                          size="sm"
                          disabled={moderatingId !== null}
                          onClick={() =>
                            void handleModeration(
                              review,
                              review.status === "published"
                                ? "hidden"
                                : "published",
                            )
                          }
                        >
                          {isModerating ? (
                            <Loader2
                              className="size-3.5 animate-spin motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          ) : null}
                          {isModerating
                            ? "Updating..."
                            : review.status === "published"
                              ? "Hide"
                              : "Restore"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {!isLoading && !loadError && pagination && pagination.totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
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
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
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
