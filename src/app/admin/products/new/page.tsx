import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "@/components/admin/product-form";
import { Button } from "@/components/ui/shadcn/button";
import { requireAdmin } from "@/lib/auth/guards";
import { listAdminCategories } from "@/lib/categories/service";

export const instant = false;

export const metadata: Metadata = {
  title: "New product",
};

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await listAdminCategories({ page: 1, limit: 100 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="New product"
        description="Create a product, then add images, variants, and stock on the edit page."
        action={
          <Button asChild variant="outline">
            <Link href="/admin/products">Back to products</Link>
          </Button>
        }
      />
      <ProductForm mode="create" categories={categories.items} />
    </div>
  );
}
