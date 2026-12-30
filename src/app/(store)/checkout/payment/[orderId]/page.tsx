import type { Metadata } from "next";
import { PaymentResultPage } from "@/components/storefront/payment-result-page";
import { requireUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Demo payment status",
};

export const instant = false;

export default async function PaymentResultRoute({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireUser();
  const { orderId } = await params;

  return <PaymentResultPage orderId={orderId} />;
}
