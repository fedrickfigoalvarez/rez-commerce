import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { ReviewModeration } from "@/components/admin/review-moderation";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Reviews",
};

export default async function AdminReviewsPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Review customer feedback and hide or restore published product reviews."
      />
      <ReviewModeration />
    </div>
  );
}
