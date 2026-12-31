"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
} from "lucide-react";
import { cn } from "cn";
import { ProductWishlistButton } from "@/components/storefront/product-wishlist-button";
import { Button } from "@/components/ui/shadcn/button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import type { CartItemDto } from "@/lib/cart/service";
import { formatIdr } from "@/lib/format";
import { notifyCartUpdated } from "@/lib/storefront/cart-count";
import type {
  ProductDetailDto,
  ProductVariantDto,
} from "@/lib/products/service";
import {
  findVariantForSelection,
  getInitialVariantSelection,
  getProductColorOptions,
  getProductSizeOptions,
  getSizeSelectionForColor,
  isVariantAvailable,
  type VariantSelection,
} from "@/lib/storefront/product-variants";

type ProductPurchasePanelProps = {
  product: ProductDetailDto;
  initialWishlistItemId?: string | null;
};

type PurchaseFeedback =
  | { tone: "success"; message: string; signInRequired?: false }
  | { tone: "error"; message: string; signInRequired?: boolean };

function getAddCartErrorMessage(error: unknown): PurchaseFeedback {
  if (error instanceof ApiClientError) {
    if (error.code === "UNAUTHENTICATED") {
      return {
        tone: "error",
        message: "Sign in to add items to your cart.",
        signInRequired: true,
      };
    }

    return { tone: "error", message: error.message };
  }

  return {
    tone: "error",
    message: "Unable to add this item to your cart right now. Please try again.",
  };
}

function getSizeUnavailableReason(
  variant: ProductVariantDto | null,
): string | undefined {
  if (!variant) {
    return "Not available in this color";
  }

  if (!isVariantAvailable(variant)) {
    return "Out of stock";
  }

  return undefined;
}

export function ProductPurchasePanel({
  product,
  initialWishlistItemId = null,
}: ProductPurchasePanelProps) {
  const activeVariants = product.variants.filter((variant) => variant.isActive);
  const colors = getProductColorOptions(activeVariants);
  const sizes = getProductSizeOptions(activeVariants);
  const [selection, setSelection] = useState<VariantSelection | null>(() =>
    getInitialVariantSelection(activeVariants),
  );
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<PurchaseFeedback | null>(null);
  const selectedVariant = findVariantForSelection(activeVariants, selection);
  const isAvailable = selectedVariant
    ? isVariantAvailable(selectedVariant)
    : false;
  const maxQuantity = selectedVariant?.stockQuantity ?? 0;
  const canChangeQuantity = Boolean(
    selectedVariant && isAvailable && !isSubmitting,
  );
  const canSubmit = Boolean(
    selectedVariant &&
      isAvailable &&
      quantity >= 1 &&
      quantity <= maxQuantity &&
      !isSubmitting,
  );
  const displayPrice = selectedVariant?.finalPrice ?? product.basePrice;

  function updateSelection(nextSelection: VariantSelection | null): void {
    setSelection(nextSelection);
    setQuantity(1);
    setFeedback(null);
  }

  function handleColorSelect(colorName: string): void {
    if (isSubmitting) {
      return;
    }

    updateSelection(
      getSizeSelectionForColor(activeVariants, colorName, selection?.size),
    );
  }

  function handleSizeSelect(size: string): void {
    if (!selection || isSubmitting) {
      return;
    }

    updateSelection({ colorName: selection.colorName, size });
  }

  function updateQuantity(nextQuantity: number): void {
    if (!selectedVariant || !isAvailable || isSubmitting) {
      return;
    }

    const clampedQuantity = Math.min(
      Math.max(nextQuantity, 1),
      selectedVariant.stockQuantity,
    );
    setQuantity(clampedQuantity);
    setFeedback(null);
  }

  async function handleAddToCart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedVariant || !canSubmit) {
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      await apiRequest<CartItemDto>("/api/v1/cart/items", {
        method: "POST",
        body: JSON.stringify({
          variantId: selectedVariant.id,
          quantity,
        }),
      });
      notifyCartUpdated();
      setFeedback({
        tone: "success",
        message: `Added ${quantity} ${
          quantity === 1 ? "item" : "items"
        } to your cart.`,
      });
    } catch (error) {
      setFeedback(getAddCartErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  let availabilityMessage = "Select a color and size to check availability.";
  let availabilityTone = "text-muted-foreground";

  if (activeVariants.length === 0) {
    availabilityMessage =
      "This product is not available in any variants right now.";
  } else if (selectedVariant && !isAvailable) {
    availabilityMessage = "This selection is out of stock.";
    availabilityTone = "text-destructive";
  } else if (selectedVariant) {
    availabilityMessage = `In stock - ${selectedVariant.stockQuantity} available.`;
    availabilityTone = "text-foreground";
  }

  let submitLabel = "Select options";
  if (activeVariants.length === 0) {
    submitLabel = "Unavailable";
  } else if (selectedVariant && !isAvailable) {
    submitLabel = "Out of stock";
  } else if (isSubmitting) {
    submitLabel = "Adding...";
  } else if (canSubmit) {
    submitLabel = "Add to cart";
  }

  return (
    <div className="mt-5">
      <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {formatIdr(displayPrice)}
      </p>

      <ProductWishlistButton
        productId={product.id}
        initialWishlistItemId={initialWishlistItemId}
      />

      <form onSubmit={handleAddToCart} className="mt-7 space-y-6">
        {colors.length > 0 ? (
          <fieldset>
            <legend className="text-sm font-semibold text-foreground">
              Color
              {selection ? (
                <span className="ml-2 font-normal text-muted-foreground">
                  {selection.colorName}
                </span>
              ) : null}
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {colors.map((color) => {
                const isSelected = selection?.colorName === color.name;

                return (
                  <Button
                    key={color.name}
                    type="button"
                    variant={isSelected ? "default" : "outline"}
                    aria-pressed={isSelected}
                    disabled={isSubmitting}
                    onClick={() => handleColorSelect(color.name)}
                    className={cn(
                      "min-h-11 gap-2 rounded-sm px-3.5 py-2 text-sm",
                      isSelected ? "font-semibold" : "bg-card font-normal",
                    )}
                  >
                    {color.code ? (
                      <span
                        aria-hidden="true"
                        className="size-4 shrink-0 rounded-full border border-border"
                        style={{ backgroundColor: color.code }}
                      />
                    ) : null}
                    <span>{color.name}</span>
                    {isSelected ? (
                      <Check className="size-3.5" aria-hidden="true" />
                    ) : null}
                  </Button>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        {sizes.length > 0 ? (
          <fieldset>
            <legend className="text-sm font-semibold text-foreground">
              Size
              {selection ? (
                <span className="ml-2 font-normal text-muted-foreground">
                  {selection.size}
                </span>
              ) : null}
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((size) => {
                const variant = selection
                  ? findVariantForSelection(activeVariants, {
                      colorName: selection.colorName,
                      size,
                    })
                  : null;
                const variantAvailable = variant
                  ? isVariantAvailable(variant)
                  : false;
                const isSelected = selection?.size === size;
                const unavailableReason = getSizeUnavailableReason(variant);

                return (
                  <span
                    key={size}
                    title={unavailableReason}
                    className="inline-flex"
                  >
                    <Button
                      type="button"
                      variant={isSelected ? "default" : "outline"}
                      aria-pressed={isSelected}
                      aria-label={
                        unavailableReason
                          ? `${size} - ${unavailableReason}`
                          : size
                      }
                      disabled={isSubmitting || !variantAvailable}
                      onClick={() => handleSizeSelect(size)}
                      className={cn(
                        "min-h-11 min-w-12 rounded-sm px-3.5 py-2 text-sm",
                        isSelected ? "font-semibold" : "bg-card font-normal",
                      )}
                    >
                      {size}
                    </Button>
                  </span>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        <p
          aria-live="polite"
          className={cn(
            "flex items-start gap-2 text-sm leading-relaxed",
            availabilityTone,
          )}
        >
          {activeVariants.length === 0 ? (
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
          ) : selectedVariant && !isAvailable ? (
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
          ) : selectedVariant ? (
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden="true"
            />
          ) : null}
          <span>{availabilityMessage}</span>
        </p>

        {activeVariants.length > 0 ? (
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p
                id="product-quantity-label"
                className="text-sm font-semibold text-foreground"
              >
                Quantity
              </p>
              <div
                role="group"
                aria-labelledby="product-quantity-label"
                className="mt-2 inline-flex items-center gap-2"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Decrease quantity"
                  disabled={!canChangeQuantity || quantity <= 1}
                  onClick={() => updateQuantity(quantity - 1)}
                  className="size-11 rounded-sm bg-card"
                >
                  <Minus className="size-4" aria-hidden="true" />
                </Button>
                <output
                  aria-live="polite"
                  className="min-w-8 text-center text-sm font-semibold text-foreground"
                >
                  {quantity}
                </output>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Increase quantity"
                  disabled={!canChangeQuantity || quantity >= maxQuantity}
                  onClick={() => updateQuantity(quantity + 1)}
                  className="size-11 rounded-sm bg-card"
                >
                  <Plus className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          <Button
            type="submit"
            disabled={!canSubmit}
            className="min-h-12 w-full rounded-sm px-5 text-sm font-semibold"
          >
            {isSubmitting ? (
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <ShoppingBag className="size-4" aria-hidden="true" />
            )}
            {submitLabel}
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
      </form>
    </div>
  );
}
