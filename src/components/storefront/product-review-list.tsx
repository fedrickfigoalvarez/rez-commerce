"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { RatingStars } from "@/components/storefront/rating-stars";
import { Button } from "@/components/ui/shadcn/button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import {
  ApiClientError,
  apiCollectionRequest,
} from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import { formatDateTime } from "@/lib/format";
import { PRODUCT_REVIEWS_PAGE_SIZE } from "@/lib/reviews/display";
import type { PublicReviewDto } from "@/lib/reviews/service";

type ProductReviewListProps = {
  identifier: string;
  initialReviews: PublicReviewDto[];
  initialPagination: PaginationMeta;
};

export function ProductReviewList({
  identifier,
  initialReviews,
  initialPagination,
}: ProductReviewListProps) {
  const [reviews, setReviews] = useState(initialReviews);
  const [pagination, setPagination] = useState(initialPagination);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const hasMore = pagination.page < pagination.totalPages;

  async function handleLoadMore() {
    if (isLoadingMore || !hasMore) {
      return;
    }

    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const nextPage = pagination.page + 1;
      const result = await apiCollectionRequest<PublicReviewDto>(
        `/api/v1/products/${encodeURIComponent(identifier)}/reviews?page=${nextPage}&limit=${PRODUCT_REVIEWS_PAGE_SIZE}`,
      );

      setReviews((current) => [...current, ...result.data]);
      setPagination(result.pagination);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setLoadMoreError(error.message);
      } else {
        setLoadMoreError(
          "Unable to load more reviews right now. Please try again.",
        );
      }
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <div className="space-y-6">
      <ul role="list" className="divide-y divide-border">
        {reviews.map((review) => (
          <li key={review.id} className="py-5 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <RatingStars rating={review.rating} />
                <span className="text-sm font-medium text-foreground">
                  {review.author.name}
                </span>
              </div>
              <time
                dateTime={review.createdAt}
                className="text-xs text-muted-foreground"
              >
                {formatDateTime(review.createdAt)}
              </time>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {review.content}
            </p>
          </li>
        ))}
      </ul>

      {loadMoreError ? (
        <FeedbackAlert tone="error">{loadMoreError}</FeedbackAlert>
      ) : null}

      {hasMore ? (
        <Button
          type="button"
          variant="outline"
          onClick={handleLoadMore}
          disabled={isLoadingMore}
          className="min-h-11 rounded-sm bg-card px-5 py-2.5"
        >
          {isLoadingMore ? (
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : null}
          {isLoadingMore ? "Loading more..." : "Load more reviews"}
        </Button>
      ) : null}
    </div>
  );
}
