import type { Metadata } from "next";
import { OrderDetail } from "@/components/account/order-detail";

export const metadata: Metadata = {
  title: "Order details",
};

export const instant = false;

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;

  return (
    <section aria-labelledby="order-detail-title" className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h1
          id="order-detail-title"
          className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          Order details
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Review the items, delivery details, and server-confirmed statuses for
          this order.
        </p>
      </header>

      <OrderDetail orderId={orderId} />
    </section>
  );
}
