"use client";

import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2, MapPin, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import {
  ApiClientError,
  apiCollectionRequest,
  apiRequest,
} from "@/lib/api/client";
import type { AddressDto } from "@/lib/addresses/service";
import type { CartItemDto } from "@/lib/cart/service";
import type { OrderDto } from "@/lib/orders/service";
import { formatIdr } from "@/lib/format";
import { notifyCartUpdated } from "@/lib/storefront/cart-count";

type CartData = {
  items: CartItemDto[];
  totalItems: number;
  subtotal: number;
};

type SnapCallbacks = {
  onSuccess: () => void;
  onPending: () => void;
  onError: () => void;
  onClose: () => void;
};

declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

type CheckoutPageProps = {
  shippingFee: number;
  midtransClientKey: string;
};

type CheckoutLoadState = "loading" | "loaded" | "error" | "unauthenticated";

function readableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

export function CheckoutPage({
  shippingFee,
  midtransClientKey,
}: CheckoutPageProps) {
  const router = useRouter();
  const [cart, setCart] = useState<CartData | null>(null);
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [loadState, setLoadState] = useState<CheckoutLoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [snapReady, setSnapReady] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderDto | null>(null);

  const loadCheckout = useCallback(async (signal?: AbortSignal) => {
    setLoadState("loading");
    setLoadError(null);

    try {
      const [loadedCart, loadedAddresses] = await Promise.all([
        apiRequest<CartData>("/api/v1/cart", { cache: "no-store", signal }),
        apiCollectionRequest<AddressDto>("/api/v1/addresses?page=1&limit=100", {
          cache: "no-store",
          signal,
        }),
      ]);

      if (signal?.aborted) return;
      setCart(loadedCart);
      setAddresses(loadedAddresses.data);
      setSelectedAddressId((current) =>
        loadedAddresses.data.some((address) => address.id === current)
          ? current
          : (loadedAddresses.data.find((address) => address.isDefault)?.id ??
            loadedAddresses.data[0]?.id ??
            ""),
      );
      setLoadState("loaded");
    } catch (error) {
      if (signal?.aborted) return;
      if (error instanceof ApiClientError && error.code === "UNAUTHENTICATED") {
        setLoadState("unauthenticated");
        return;
      }
      setLoadError(readableError(error, "Checkout details could not be loaded."));
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => void loadCheckout(controller.signal),
      0,
    );
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [loadCheckout]);

  const itemsAvailable = Boolean(cart?.items.length) && Boolean(
    cart?.items.every(
      (item) =>
        item.variant.isActive &&
        item.variant.stockQuantity >= item.quantity,
    ),
  );
  const total = (cart?.subtotal ?? 0) + shippingFee;

  async function openPayment(order: OrderDto) {
    if (!snapReady || !window.snap) {
      setActionError(
        "Midtrans Sandbox did not load. Order is saved; retry payment when the connection is ready.",
      );
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    try {
      const payment = await apiRequest<{ token: string; redirectUrl: string }>(
        `/api/v1/orders/${encodeURIComponent(order.id)}/payments`,
        { method: "POST" },
      );
      window.snap.pay(payment.token, {
        onSuccess: () =>
          router.push(`/checkout/payment/${encodeURIComponent(order.id)}`),
        onPending: () =>
          router.push(`/checkout/payment/${encodeURIComponent(order.id)}`),
        onError: () =>
          router.push(`/checkout/payment/${encodeURIComponent(order.id)}`),
        onClose: () =>
          setNotice(
            "Payment window closed. Order and payment status remain unchanged until confirmed by the server.",
          ),
      });
    } catch (error) {
      setActionError(
        `${readableError(error, "Payment could not be started.")} Your order remains saved; retry payment below.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePlaceOrder() {
    if (!selectedAddressId || isSubmitting) return;

    setIsSubmitting(true);
    setActionError(null);
    setNotice(null);

    try {
      const order = await apiRequest<OrderDto>("/api/v1/orders", {
        method: "POST",
        body: JSON.stringify({ addressId: selectedAddressId }),
      });
      setCreatedOrder(order);
      notifyCartUpdated();
      await openPayment(order);
    } catch (error) {
      setActionError(
        readableError(error, "Your order could not be created. Please try again."),
      );
      await loadCheckout();
    } finally {
      setIsSubmitting(false);
    }
  }

  if (loadState === "loading") {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-64" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </main>
    );
  }

  if (loadState === "unauthenticated") {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <EmptyState
          title="Sign in to check out"
          description="Your cart and saved addresses belong to your account."
          action={
            <Button asChild>
              <Link href="/sign-in?callbackURL=%2Fcheckout">Sign in</Link>
            </Button>
          }
        />
      </main>
    );
  }

  if (loadState === "error") {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <FeedbackAlert tone="error">{loadError}</FeedbackAlert>
        <Button className="mt-4" onClick={() => void loadCheckout()}>
          Try again
        </Button>
      </main>
    );
  }

  return (
    <main className="flex-1">
      {midtransClientKey ? (
        <Script
          id="midtrans-snap"
          src="https://app.sandbox.midtrans.com/snap/snap.js"
          data-client-key={midtransClientKey}
          strategy="afterInteractive"
          onReady={() => setSnapReady(true)}
          onError={() =>
            setActionError(
              "Midtrans Sandbox could not be loaded. Check your connection and retry.",
            )
          }
        />
      ) : null}
      <header className="border-b border-border">
        <div className="mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Secure demo checkout
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Checkout
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Review delivery address and order. Midtrans Sandbox simulates payment;
            no real money is charged.
          </p>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-8">
        <div className="space-y-8">
          {actionError ? <FeedbackAlert tone="error">{actionError}</FeedbackAlert> : null}
          {notice ? <FeedbackAlert tone="info">{notice}</FeedbackAlert> : null}

          {createdOrder ? (
            <section
              className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6"
              aria-labelledby="order-created-title"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Order created
                </p>
                <h2 id="order-created-title" className="mt-1 text-lg font-semibold">
                  Order {createdOrder.id.slice(0, 8)}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Server-calculated total: {formatIdr(createdOrder.total)}
                </p>
              </div>
              <Button
                type="button"
                disabled={isSubmitting || !snapReady}
                onClick={() => void openPayment(createdOrder)}
                className="min-h-11 rounded-sm px-5"
              >
                {isSubmitting ? (
                  <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : null}
                Retry payment
              </Button>
              <Button
                asChild
                type="button"
                variant="outline"
                className="ml-2 min-h-11 rounded-sm bg-card px-4"
              >
                <Link
                  href={`/checkout/payment/${encodeURIComponent(createdOrder.id)}`}
                >
                  Check server status
                </Link>
              </Button>
            </section>
          ) : null}

          {!createdOrder && addresses.length === 0 ? (
            <EmptyState
              title="Add a shipping address first"
              description="Checkout needs a saved address. Add one to your account, then return here."
              action={
                <Button asChild>
                  <Link href="/account/addresses">Manage addresses</Link>
                </Button>
              }
            />
          ) : !createdOrder ? (
            <section aria-labelledby="shipping-address-title">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted">
                  <MapPin aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h2 id="shipping-address-title" className="text-lg font-semibold">
                    Shipping address
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Select where we should send your order.
                  </p>
                </div>
              </div>
              <fieldset className="space-y-3">
                <legend className="sr-only">Choose a shipping address</legend>
                {addresses.map((address) => (
                  <label
                    key={address.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border p-4 outline-none transition-colors focus-within:ring-3 focus-within:ring-primary/40 ${
                      selectedAddressId === address.id
                        ? "border-primary bg-primary/5"
                        : "border-border bg-card"
                    }`}
                  >
                    <input
                      type="radio"
                      name="shippingAddress"
                      value={address.id}
                      checked={selectedAddressId === address.id}
                      onChange={() => setSelectedAddressId(address.id)}
                      className="mt-1 size-4 accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {address.recipientName}
                        {address.isDefault ? (
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
                            Default
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {address.phoneNumber}
                      </span>
                      <span className="mt-2 block text-sm leading-relaxed">
                        {address.addressLine}, {address.city}, {address.province}{" "}
                        {address.postalCode}
                      </span>
                      {address.notes ? (
                        <span className="mt-1 block text-sm text-muted-foreground">
                          Note: {address.notes}
                        </span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </fieldset>
              <Button
                asChild
                variant="outline"
                className="mt-4 min-h-10 rounded-sm bg-card px-4"
              >
                <Link href="/account/addresses">Manage saved addresses</Link>
              </Button>
            </section>
          ) : null}

          {cart?.items.length ? (
            <section aria-labelledby="checkout-items-title">
              <h2 id="checkout-items-title" className="mb-3 text-lg font-semibold">
                Items ({cart.totalItems})
              </h2>
              <ul className="divide-y divide-border border-y border-border">
                {cart.items.map((item) => (
                  <li key={item.id} className="flex gap-4 py-4">
                    <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-md bg-muted">
                      {item.product.primaryImage ? (
                        <Image
                          src={item.product.primaryImage.publicUrl}
                          alt={item.product.primaryImage.altText?.trim() || item.product.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center text-xs text-muted-foreground">
                          No image
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{item.product.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {item.variant.colorName} · Size {item.variant.size} · Qty{" "}
                          {item.quantity}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold">
                        {formatIdr(item.lineTotal)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : !createdOrder ? (
            <EmptyState
              title="Your cart is empty"
              description="Add something from the collection before checkout."
              action={
                <Button asChild>
                  <Link href="/products">Browse products</Link>
                </Button>
              }
            />
          ) : null}
        </div>

        {!createdOrder ? (
          <aside
            aria-labelledby="checkout-summary-title"
            className="border-t border-border pt-5 lg:sticky lg:top-24 lg:border-t-0 lg:pt-0"
          >
            <h2 id="checkout-summary-title" className="text-lg font-semibold">
              Order summary
            </h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-semibold">{formatIdr(cart?.subtotal ?? 0)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Flat-rate demo shipping</dt>
                <dd className="font-semibold">{formatIdr(shippingFee)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-4 text-base">
                <dt className="font-semibold">Estimated total</dt>
                <dd className="font-semibold">{formatIdr(total)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Final prices, shipping, and total are recalculated by the server when
              you place the order.
            </p>
            <Button
              type="button"
              disabled={
                !itemsAvailable ||
                !selectedAddressId ||
                isSubmitting ||
                addresses.length === 0 ||
                !midtransClientKey ||
                !snapReady
              }
              onClick={() => void handlePlaceOrder()}
              aria-busy={isSubmitting}
              className="mt-6 min-h-12 w-full rounded-sm px-5"
            >
              {isSubmitting ? (
                <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <ShieldCheck aria-hidden="true" />
              )}
              {isSubmitting ? "Creating order…" : "Place order and pay"}
            </Button>
            {!midtransClientKey ? (
              <p className="mt-3 text-sm text-destructive">
                Midtrans Sandbox client key is not configured. Checkout is unavailable until the demo payment setup is complete.
              </p>
            ) : !snapReady ? (
              <p className="mt-3 text-center text-xs text-muted-foreground" role="status">
                Loading Midtrans Sandbox…
              </p>
            ) : null}
            {!itemsAvailable && cart?.items.length ? (
              <p className="mt-3 text-sm text-destructive">
                Some cart items are unavailable or have insufficient stock.{" "}
                <Link className="underline underline-offset-4" href="/cart">
                  Review your cart
                </Link>
                .
              </p>
            ) : null}
            <p className="mt-3 text-center text-xs text-muted-foreground">
              DEMO · Midtrans Sandbox · No real payment
            </p>
          </aside>
        ) : null}
      </div>
    </main>
  );
}
