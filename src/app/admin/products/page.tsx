import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { ProductList } from "@/components/admin/product-list";
import { buttonClassName } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Products",
};

export default async function AdminProductsPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Search, filter, edit, and archive catalog products."
        action={
          <Link
            href="/admin/products/new"
            className={buttonClassName("primary")}
          >
            New product
          </Link>
        }
      />
      <Suspense
        fallback={
          <div
            role="status"
            aria-live="polite"
            className="rounded-sm border border-border bg-surface p-6 text-sm text-muted"
          >
            Loading products...
          </div>
        }
      >
        <ProductList />
      </Suspense>
    </div>
  );
}
