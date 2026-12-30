import type { Metadata } from "next";
import { OrderHistory } from "@/components/account/order-history";

export const metadata: Metadata = {
  title: "Orders",
};

export default function OrdersPage() {
  return (
    <section aria-labelledby="orders-title" className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h1
          id="orders-title"
          className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          Orders
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Review your orders, payment status, and fulfillment progress.
        </p>
      </header>

      <OrderHistory />
    </section>
  );
}
