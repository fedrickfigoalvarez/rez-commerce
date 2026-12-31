"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";
import { Button } from "@/components/ui/shadcn/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError, apiRequest, apiRequestNoContent } from "@/lib/api/client";
import type { CartItemDto } from "@/lib/cart/service";
import { formatIdr } from "@/lib/format";
import { notifyCartUpdated } from "@/lib/storefront/cart-count";
import { getScrollRevealDelay } from "@/lib/storefront/scroll-reveal";

type CartData = {
  items: CartItemDto[];
  totalItems: number;
  subtotal: number;
};

type CartLoadState = "loading" | "loaded" | "error" | "unauthenticated";

function CartItemsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-5">
      {[0, 1].map((item) => (
        <div key={item} className="flex gap-4 border-b border-border pb-5">
          <Skeleton className="size-28 shrink-0 rounded-lg sm:size-36" />
          <div className="flex flex-1 flex-col gap-3 py-1">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-auto h-9 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function CartItemRow({
  item,
  isBusy,
  delay,
  onUpdate,
  onRemove,
}: {
  item: CartItemDto;
  isBusy: boolean;
  delay: number;
  onUpdate: (item: CartItemDto, quantity: number) => void;
  onRemove: (item: CartItemDto) => void;
}) {
  const isAvailable = item.variant.isActive && item.variant.stockQuantity > 0;
  const image = item.product.primaryImage;

  return (
    <ScrollReveal
      as="li"
      delay={delay}
      className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b border-border py-5 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:gap-6"
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-muted">
        {image ? (
          <Image
            src={image.publicUrl}
            alt={image.altText?.trim() || item.product.name}
            fill
            sizes="(min-width: 640px) 128px, 88px"
            className="object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label={`No image available for ${item.product.name}`}
            className="flex h-full items-center justify-center px-2 text-center text-xs text-muted-foreground"
          >
            No image
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/products/${encodeURIComponent(item.product.slug)}`}
              className="rounded-sm text-base font-semibold text-foreground outline-none hover:underline focus-visible:ring-3 focus-visible:ring-primary/50 sm:text-lg"
            >
              {item.product.name}
            </Link>
            <p className="mt-1 text-sm text-muted-foreground">
              {item.variant.colorName} · Size {item.variant.size}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">SKU {item.variant.sku}</p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-foreground sm:hidden">
            {formatIdr(item.lineTotal)}
          </p>
        </div>

        {!isAvailable ? (
          <p className="mt-3 text-sm font-medium text-destructive">
            No longer available. Remove this item to continue.
          </p>
        ) : item.quantity > item.variant.stockQuantity ? (
          <p className="mt-3 text-sm font-medium text-warning">
            Only {item.variant.stockQuantity} available. Update quantity to continue.
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-5">
          <div>
            <p className="text-sm text-muted-foreground">
              {formatIdr(item.unitPrice)} each
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Decrease quantity of ${item.product.name}`}
                disabled={isBusy || !isAvailable || item.quantity <= 1}
                onClick={() => onUpdate(item, item.quantity - 1)}
                className="size-9 rounded-sm bg-card"
              >
                <Minus aria-hidden="true" />
              </Button>
              <output
                aria-label={`${item.product.name} quantity`}
                aria-live="polite"
                className="min-w-8 text-center text-sm font-semibold"
              >
                {item.quantity}
              </output>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Increase quantity of ${item.product.name}`}
                disabled={
                  isBusy ||
                  !isAvailable ||
                  item.quantity >= item.variant.stockQuantity
                }
                onClick={() => onUpdate(item, item.quantity + 1)}
                className="size-9 rounded-sm bg-card"
              >
                <Plus aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={isBusy}
                onClick={() => onRemove(item)}
                className="ml-1 min-h-9 gap-2 rounded-sm px-2 text-muted-foreground hover:text-destructive"
              >
                {isBusy ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Trash2 className="size-4" aria-hidden="true" />
                )}
                <span className="sr-only sm:not-sr-only">Remove</span>
              </Button>
            </div>
          </div>

          <p className="hidden text-sm font-semibold text-foreground sm:block">
            {formatIdr(item.lineTotal)}
          </p>
        </div>
      </div>
    </ScrollReveal>
  );
}

export function CartPage() {
  const [cart, setCart] = useState<CartData | null>(null);
  const [loadState, setLoadState] = useState<CartLoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const loadCart = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;

    if (!silent) {
      setLoadState("loading");
      setError(null);
    }

    try {
      const result = await apiRequest<CartData>("/api/v1/cart", {
        cache: "no-store",
      });
      setCart(result);
      setLoadState("loaded");
      setError(null);
    } catch (loadError) {
      if (
        loadError instanceof ApiClientError &&
        loadError.code === "UNAUTHENTICATED"
      ) {
        setCart(null);
        setLoadState("unauthenticated");
        return;
      }

      if (silent) {
        setError(
          "Your cart changed, but the latest totals could not be loaded. Refresh the page to see them.",
        );
        return;
      }

      setLoadState("error");
      setError(
        getReadableError(
          loadError,
          "We couldn't load your shopping bag. Please try again.",
        ),
      );
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadCart(), 0);

    return () => window.clearTimeout(timeout);
  }, [loadCart]);

  function handleMutationError(mutationError: unknown) {
    if (
      mutationError instanceof ApiClientError &&
      mutationError.code === "UNAUTHENTICATED"
    ) {
      setCart(null);
      setLoadState("unauthenticated");
      return;
    }

    setError(
      getReadableError(
        mutationError,
        "Your shopping bag could not be updated. Please try again.",
      ),
    );
  }

  async function refreshCart() {
    await loadCart({ silent: true });
  }

  async function updateItem(item: CartItemDto, quantity: number) {
    setBusyItemId(item.id);
    setError(null);

    try {
      await apiRequest<CartItemDto>(`/api/v1/cart/items/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      });
      notifyCartUpdated();
      await refreshCart();
    } catch (updateError) {
      handleMutationError(updateError);
    } finally {
      setBusyItemId(null);
    }
  }

  async function removeItem(item: CartItemDto) {
    setBusyItemId(item.id);
    setError(null);

    try {
      await apiRequestNoContent(
        `/api/v1/cart/items/${encodeURIComponent(item.id)}`,
        { method: "DELETE" },
      );
      notifyCartUpdated();
      await refreshCart();
    } catch (removeError) {
      handleMutationError(removeError);
    } finally {
      setBusyItemId(null);
    }
  }

  return (
    <main className="flex flex-1 flex-col">
      <header className="border-b border-border">
        <ScrollReveal className="mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Your selection
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            Shopping bag
          </h1>
          {cart && loadState === "loaded" ? (
            <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
              {cart.totalItems} {cart.totalItems === 1 ? "item" : "items"}
            </p>
          ) : null}
        </ScrollReveal>
      </header>

      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {error ? (
          <div className="mb-6">
            <FeedbackAlert tone="error">{error}</FeedbackAlert>
          </div>
        ) : null}

        {loadState === "loading" ? (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <CartItemsSkeleton />
            <Skeleton aria-hidden="true" className="h-64 w-full rounded-xl" />
          </div>
        ) : loadState === "unauthenticated" ? (
          <EmptyState
            title="Sign in to see your shopping bag"
            description="Your cart is saved to your account, so sign in to view and manage your items."
            action={
              <Button asChild className="min-h-11 rounded-sm px-5">
                <Link href="/sign-in?callbackURL=%2Fcart">Sign in</Link>
              </Button>
            }
          />
        ) : loadState === "error" ? (
          <EmptyState
            title="We couldn't load your shopping bag"
            description="Your items are still safe. Try loading your cart again."
            action={
              <Button
                type="button"
                onClick={() => void loadCart()}
                className="min-h-11 rounded-sm px-5"
              >
                Try again
              </Button>
            }
          />
        ) : cart && cart.items.length === 0 ? (
          <EmptyState
            title="Your shopping bag is empty"
            description="Explore the collection and add a piece you love."
            action={
              <Button asChild className="min-h-11 rounded-sm px-5">
                <Link href="/products">
                  <ShoppingBag aria-hidden="true" />
                  Browse products
                </Link>
              </Button>
            }
          />
        ) : cart ? (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
            <section aria-labelledby="cart-items-title" className="min-w-0">
              <h2 id="cart-items-title" className="sr-only">
                Items in your shopping bag
              </h2>
              <ul className="divide-y divide-border">
                {cart.items.map((item, index) => (
                  <CartItemRow
                    key={item.id}
                    item={item}
                    isBusy={busyItemId === item.id}
                    delay={getScrollRevealDelay(index)}
                    onUpdate={(cartItem, quantity) =>
                      void updateItem(cartItem, quantity)
                    }
                    onRemove={(cartItem) => void removeItem(cartItem)}
                  />
                ))}
              </ul>
              <Link
                href="/products"
                className="mt-6 inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-primary/50"
              >
                Continue shopping
              </Link>
            </section>

            <aside
              aria-labelledby="order-summary-title"
              className="border-t border-border pt-5 lg:sticky lg:top-24 lg:border-t-0 lg:pt-0"
            >
              <ScrollReveal delay={0.08}>
                <h2 id="order-summary-title" className="text-lg font-semibold">
                  Order summary
                </h2>
                <dl className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Subtotal</dt>
                    <dd className="font-semibold">{formatIdr(cart.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Shipping</dt>
                    <dd className="text-muted-foreground">Calculated at checkout</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-t border-border pt-4 text-base">
                    <dt className="font-semibold">Total</dt>
                    <dd className="font-semibold">{formatIdr(cart.subtotal)}</dd>
                  </div>
                </dl>
                {cart.items.every(
                  (item) =>
                    item.variant.isActive &&
                    item.variant.stockQuantity >= item.quantity,
                ) ? (
                  <Button asChild className="mt-6 min-h-12 w-full rounded-sm px-5">
                    <Link href="/checkout">Continue to checkout</Link>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled
                    className="mt-6 min-h-12 w-full rounded-sm px-5"
                  >
                    Checkout unavailable
                  </Button>
                )}
                <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                  Shipping and final totals are confirmed by the server at checkout.
                </p>
              </ScrollReveal>
            </aside>
          </div>
        ) : null}
      </div>
    </main>
  );
}
