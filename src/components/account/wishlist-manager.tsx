"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { HeartOff, ImageOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import {
  ApiClientError,
  apiCollectionRequest,
  apiRequestNoContent,
} from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import { formatIdr } from "@/lib/format";
import { getProductDetailHref } from "@/lib/storefront/links";
import type { WishlistItemDto } from "@/lib/wishlist/service";

const PAGE_SIZE = 20;

type Feedback = {
  tone: "success" | "error";
  message: string;
};

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function WishlistSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Loading wishlist...</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex gap-4 rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <Skeleton className="size-24 shrink-0 rounded-lg sm:size-28" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-48 max-w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

function WishlistThumbnail({ product }: { product: WishlistItemDto["product"] }) {
  const imageAlt = product.primaryImage?.altText?.trim() || product.name;
  const content = product.primaryImage ? (
    <Image
      src={product.primaryImage.publicUrl}
      alt={imageAlt}
      fill
      sizes="112px"
      className="object-cover"
    />
  ) : (
    <div
      aria-hidden="true"
      className="flex h-full items-center justify-center text-muted-foreground"
    >
      <ImageOff className="size-6" />
    </div>
  );
  const className =
    "relative block size-24 shrink-0 overflow-hidden rounded-lg border border-border bg-muted sm:size-28";

  if (product.status !== "active") {
    return <div className={className}>{content}</div>;
  }

  return (
    <Link
      href={getProductDetailHref(product.slug)}
      className={`${className} outline-none focus-visible:ring-3 focus-visible:ring-ring/50`}
    >
      {content}
    </Link>
  );
}

export function WishlistManager() {
  const [items, setItems] = useState<WishlistItemDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadWishlist() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await apiCollectionRequest<WishlistItemDto>(
          `/api/v1/wishlist/items?page=${page}&limit=${PAGE_SIZE}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!active) {
          return;
        }

        setItems(result.data);
        setPagination(result.pagination);
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setItems([]);
        setPagination(null);
        setLoadError(
          getReadableError(
            caughtError,
            "Unable to load your wishlist right now. Please try again.",
          ),
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadWishlist();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, reloadKey]);

  async function handleRemove(item: WishlistItemDto): Promise<void> {
    if (removingId) {
      return;
    }

    setRemovingId(item.id);
    setFeedback(null);

    try {
      await apiRequestNoContent(
        `/api/v1/wishlist/items/${encodeURIComponent(item.id)}`,
        { method: "DELETE" },
      );
      setFeedback({
        tone: "success",
        message: `Removed ${item.product.name} from your wishlist.`,
      });

      if (items.length === 1 && page > 1) {
        setPage((current) => Math.max(1, current - 1));
      } else {
        setReloadKey((current) => current + 1);
      }
    } catch (error) {
      setFeedback({
        tone: "error",
        message: getReadableError(
          error,
          "Unable to remove this item right now. Please try again.",
        ),
      });
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Saved items
        </h2>
        {pagination && !isLoading ? (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {pagination.total} {pagination.total === 1 ? "product" : "products"}
          </p>
        ) : null}
      </div>

      {feedback ? (
        <FeedbackAlert tone={feedback.tone}>{feedback.message}</FeedbackAlert>
      ) : null}

      {isLoading ? (
        <WishlistSkeleton />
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
      ) : items.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Save products you want to revisit and they will appear here."
          action={
            <Button asChild className="min-h-11 rounded-sm px-5">
              <Link href="/products">Browse products</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const product = item.product;
            const isAvailable = product.status === "active";
            const isRemoving = removingId === item.id;

            return (
              <li
                key={item.id}
                className="rounded-xl border border-border bg-card"
              >
                <div className="flex gap-4 p-4 sm:p-5">
                  <WishlistThumbnail product={product} />

                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        {product.category.name}
                      </p>
                      <h3 className="mt-1 text-base font-medium leading-snug text-foreground">
                        {isAvailable ? (
                          <Link
                            href={getProductDetailHref(product.slug)}
                            className="rounded-sm outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            {product.name}
                          </Link>
                        ) : (
                          product.name
                        )}
                      </h3>
                      <p className="mt-1 text-sm font-semibold tracking-tight text-foreground">
                        {formatIdr(product.basePrice)}
                      </p>
                      {!isAvailable ? (
                        <p className="mt-1 text-xs font-medium text-destructive">
                          No longer available
                        </p>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isRemoving}
                      onClick={() => void handleRemove(item)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="min-h-10 shrink-0 rounded-sm bg-card px-3"
                    >
                      {isRemoving ? (
                        <Loader2
                          className="size-4 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                      ) : (
                        <HeartOff className="size-4" aria-hidden="true" />
                      )}
                      {isRemoving ? "Removing..." : "Remove"}
                    </Button>
                  </div>
                </div>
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
