import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "@/components/admin/product-form";
import { buttonClassName } from "@/components/ui/button";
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
        description="Create a product, then add variants and stock on the edit page."
        action={
          <Link
            href="/admin/products"
            className={buttonClassName("secondary")}
          >
            Back to products
          </Link>
        }
      />
      <ProductForm mode="create" categories={categories.items} />
    </div>
  );
}
