import type { Metadata } from "next";
import { OrderDetail } from "@/components/admin/order-detail";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Order details",
};

type AdminOrderDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminOrderDetailPage({
  params,
}: AdminOrderDetailPageProps) {
  await requireAdmin();
  const { id } = await params;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order details"
        description="Review the customer, shipping address, item snapshots, payment information, and allowed fulfillment updates."
      />
      <OrderDetail orderId={id} />
    </div>
  );
}
