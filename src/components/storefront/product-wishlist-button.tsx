"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Loader2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/shadcn/button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import {
  ApiClientError,
  apiRequest,
  apiRequestNoContent,
} from "@/lib/api/client";
import type { WishlistItemDto } from "@/lib/wishlist/service";

type ProductWishlistButtonProps = {
  productId: string;
  initialWishlistItemId: string | null;
};

type WishlistFeedback =
  | { tone: "success"; message: string; signInRequired?: false }
  | { tone: "error"; message: string; signInRequired?: boolean };

export function ProductWishlistButton({
  productId,
  initialWishlistItemId,
}: ProductWishlistButtonProps) {
  const [wishlistItemId, setWishlistItemId] = useState(initialWishlistItemId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<WishlistFeedback | null>(null);
  const isSaved = Boolean(wishlistItemId);

  async function handleToggle(): Promise<void> {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      if (wishlistItemId) {
        await apiRequestNoContent(
          `/api/v1/wishlist/items/${encodeURIComponent(wishlistItemId)}`,
          { method: "DELETE" },
        );
        setWishlistItemId(null);
        setFeedback({
          tone: "success",
          message: "Removed from your wishlist.",
        });
      } else {
        const item = await apiRequest<WishlistItemDto>(
          "/api/v1/wishlist/items",
          {
            method: "POST",
            body: JSON.stringify({ productId }),
          },
        );
        setWishlistItemId(item.id);
        setFeedback({
          tone: "success",
          message: "Saved to your wishlist.",
        });
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === "UNAUTHENTICATED") {
          setFeedback({
            tone: "error",
            message: "Sign in to save products to your wishlist.",
            signInRequired: true,
          });
        } else if (error.code === "NOT_FOUND" && wishlistItemId) {
          setWishlistItemId(null);
          setFeedback({
            tone: "success",
            message: "Removed from your wishlist.",
          });
        } else {
          setFeedback({ tone: "error", message: error.message });
        }
      } else {
        setFeedback({
          tone: "error",
          message: wishlistItemId
            ? "Unable to update your wishlist right now. Please try again."
            : "Unable to save this product to your wishlist right now. Please try again.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-4 space-y-2">
      <Button
        type="button"
        variant="outline"
        aria-pressed={isSaved}
        disabled={isSubmitting}
        onClick={() => void handleToggle()}
        className="min-h-11 w-full rounded-sm bg-card px-4 text-sm"
      >
        {isSubmitting ? (
          <Loader2
            className="size-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          <Heart
            className={cn("size-4", isSaved && "fill-current")}
            aria-hidden="true"
          />
        )}
        {isSubmitting
          ? "Updating..."
          : isSaved
            ? "Saved to wishlist"
            : "Save to wishlist"}
      </Button>

      {feedback ? (
        <FeedbackAlert tone={feedback.tone}>
          {feedback.message}
          {feedback.tone === "error" && feedback.signInRequired ? (
            <>
              {" "}
              <Link
                href="/sign-in"
                className="font-semibold underline underline-offset-4"
              >
                Sign in
              </Link>
            </>
          ) : null}
        </FeedbackAlert>
      ) : null}
    </div>
  );
}
