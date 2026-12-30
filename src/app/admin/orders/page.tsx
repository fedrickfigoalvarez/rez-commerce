import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderList } from "@/components/admin/order-list";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/shadcn/card";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Orders",
};

export default async function AdminOrdersPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Review customer orders, shipping details, and payment status, then apply allowed fulfillment updates."
      />
      <Suspense
        fallback={
          <Card
            role="status"
            aria-live="polite"
            className="p-6 text-sm text-muted-foreground"
          >
            Loading orders...
          </Card>
        }
      >
        <OrderList />
      </Suspense>
    </div>
  );
}
