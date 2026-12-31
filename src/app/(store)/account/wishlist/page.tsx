import type { Metadata } from "next";
import { WishlistManager } from "@/components/account/wishlist-manager";

export const metadata: Metadata = {
  title: "Wishlist",
};

export default function WishlistPage() {
  return (
    <section aria-labelledby="wishlist-title" className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h1
          id="wishlist-title"
          className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          Wishlist
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Keep track of products you want to revisit and remove items you no
          longer need.
        </p>
      </header>

      <WishlistManager />
    </section>
  );
}
