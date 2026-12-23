import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { buttonClassName } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Admin",
};

export default async function AdminPage() {
  await requireAdmin();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Catalog administration"
        description="Manage products, variants, and categories for the storefront."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-sm border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-foreground">Products</h2>
          <p className="mt-1.5 text-sm text-muted">
            Create and edit products, manage variants and stock, and publish or
            archive catalog items.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/admin/products"
              className={buttonClassName("primary", "sm")}
            >
              Manage products
            </Link>
            <Link
              href="/admin/products/new"
              className={buttonClassName("secondary", "sm")}
            >
              New product
            </Link>
          </div>
        </section>

        <section className="rounded-sm border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-foreground">Categories</h2>
          <p className="mt-1.5 text-sm text-muted">
            Organize the catalog by creating, editing, archiving, and
            reactivating categories.
          </p>
          <div className="mt-4">
            <Link
              href="/admin/categories"
              className={buttonClassName("primary", "sm")}
            >
              Manage categories
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
