import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/category-manager";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Categories",
};

export default async function AdminCategoriesPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Create, edit, archive, and reactivate catalog categories."
      />
      <CategoryManager />
    </div>
  );
}
