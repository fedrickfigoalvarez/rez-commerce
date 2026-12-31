"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import {
  getCartCountDisplay,
  getCartCountLabel,
  subscribeToCartUpdates,
} from "@/lib/storefront/cart-count";

type CartSummary = {
  totalItems: number;
};

export function StoreCartLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let isActive = true;
    let requestVersion = 0;

    async function refreshCount() {
      const version = ++requestVersion;

      try {
        const cart = await apiRequest<CartSummary>("/api/v1/cart", {
          cache: "no-store",
        });

        if (isActive && version === requestVersion) {
          setCount(cart.totalItems);
        }
      } catch (error) {
        if (!isActive || version !== requestVersion) {
          return;
        }

        if (error instanceof ApiClientError && error.code === "UNAUTHENTICATED") {
          setCount(0);
        }
      }
    }

    void refreshCount();
    const unsubscribe = subscribeToCartUpdates(() => void refreshCount());

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, []);

  const label = getCartCountLabel(count);

  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="relative size-10 rounded-full"
    >
      <Link href="/cart" aria-label={label} title={label}>
        <ShoppingBag className="size-4" aria-hidden="true" />
        {count > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-semibold leading-5 text-primary-foreground ring-2 ring-background"
          >
            {getCartCountDisplay(count)}
          </span>
        ) : null}
      </Link>
    </Button>
  );
}
