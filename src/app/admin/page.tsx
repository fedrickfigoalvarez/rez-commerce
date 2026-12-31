import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardSummary } from "@/components/admin/dashboard-summary";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/shadcn/card";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function AdminPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Monitor order activity, paid revenue, catalog size, and inventory health from live store records."
      />
      <Suspense
        fallback={
          <Card
            role="status"
            aria-live="polite"
            className="p-6 text-sm text-muted-foreground"
          >
            Loading dashboard...
          </Card>
        }
      >
        <DashboardSummary />
      </Suspense>
    </div>
  );
}
