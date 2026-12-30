import type { Metadata } from "next";
import { CheckoutPage } from "@/components/storefront/checkout-page";
import { requireUser } from "@/lib/auth/guards";
import { getShippingConfig } from "@/lib/orders/config";

export const metadata: Metadata = {
  title: "Checkout",
};

export const instant = false;

export default async function CheckoutRoute() {
  await requireUser();
  const { flatRate } = getShippingConfig();
  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? "";

  return <CheckoutPage shippingFee={flatRate} midtransClientKey={clientKey} />;
}
