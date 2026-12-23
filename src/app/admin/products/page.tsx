import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { ProductList } from "@/components/admin/product-list";
import { Button } from "@/components/ui/shadcn/button";
import { Card } from "@/components/ui/shadcn/card";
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
          <Button asChild>
            <Link href="/admin/products/new">New product</Link>
          </Button>
        }
      />
      <Suspense
        fallback={
          <Card
            role="status"
            aria-live="polite"
            className="p-6 text-sm text-muted-foreground"
          >
            Loading products...
          </Card>
        }
      >
        <ProductList />
      </Suspense>
    </div>
  );
}
