import { Suspense } from "react";
import { ProductReviewList } from "@/components/storefront/product-review-list";
import { RatingStars } from "@/components/storefront/rating-stars";
import { StoreSectionError } from "@/components/storefront/store-section-error";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError } from "@/lib/api/client";
import { PRODUCT_REVIEWS_PAGE_SIZE } from "@/lib/reviews/display";
import { getStorefrontProductReviews } from "@/lib/storefront/catalog";

type ProductReviewsProps = {
  identifier: string;
  averageRating: number | null;
  reviewCount: number;
};

function ReviewListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading reviews...</span>
      {[0, 1, 2].map((item) => (
        <div key={item} aria-hidden="true" className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-3/4 max-w-lg" />
        </div>
      ))}
    </div>
  );
}

async function ProductReviewsLoader({ identifier }: { identifier: string }) {
  let reviewList;

  try {
    reviewList = await getStorefrontProductReviews(identifier, {
      page: 1,
      limit: PRODUCT_REVIEWS_PAGE_SIZE,
    });
  } catch (error) {
    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load product reviews:", error);

    return (
      <StoreSectionError message="Reviews could not be loaded right now. Please try again." />
    );
  }

  if (reviewList.items.length === 0) {
    return (
      <EmptyState
        title="No reviews yet"
        description="Published reviews will appear here once eligible customers share their experience."
      />
    );
  }

  return (
    <ProductReviewList
      identifier={identifier}
      initialReviews={reviewList.items}
      initialPagination={reviewList.pagination}
    />
  );
}

export function ProductReviews({
  identifier,
  averageRating,
  reviewCount,
}: ProductReviewsProps) {
  return (
    <section
      id="reviews"
      aria-labelledby="product-reviews-title"
      className="mt-14 scroll-mt-24 border-t border-border pt-8"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Reviews
        </p>
        <h2
          id="product-reviews-title"
          className="mt-2 font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl"
        >
          Customer reviews
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Feedback from customers who purchased this product.
        </p>
        {reviewCount > 0 && averageRating !== null ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <RatingStars rating={averageRating} />
            <span className="font-semibold text-foreground">
              {averageRating.toFixed(1)} out of 5
            </span>
            <span className="text-muted-foreground">
              ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
            </span>
          </div>
        ) : null}
      </div>
      <div className="mt-6">
        <Suspense fallback={<ReviewListSkeleton />}>
          <ProductReviewsLoader identifier={identifier} />
        </Suspense>
      </div>
    </section>
  );
}
