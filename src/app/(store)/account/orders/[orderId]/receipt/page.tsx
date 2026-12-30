import type { Metadata } from "next";
import { OrderReceipt } from "@/components/account/order-receipt";
import { requireUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Receipt",
};

export const instant = false;

export default async function OrderReceiptPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireUser();
  const { orderId } = await params;

  return (
    <section aria-labelledby="receipt-page-title" className="space-y-6">
      <header className="print:hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h1
          id="receipt-page-title"
          className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          Receipt
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Review the stored order snapshot and print it or save it as a PDF.
        </p>
      </header>

      <OrderReceipt orderId={orderId} />
    </section>
  );
}
