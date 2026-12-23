import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { ProductEditor } from "@/components/admin/product-editor";
import { buttonClassName } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { requireAdmin } from "@/lib/auth/guards";
import {
  listAdminCategories,
  type ActiveCategoryList,
} from "@/lib/categories/service";
import { getAdminProduct, type ProductDetailDto } from "@/lib/products/service";

export const instant = false;

export const metadata: Metadata = {
  title: "Edit product",
};

type EditProductPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string | string[] }>;
};

export default async function EditProductPage({
  params,
  searchParams,
}: EditProductPageProps) {
  await requireAdmin();
  const { id } = await params;
  const { created } = await searchParams;

  let product: ProductDetailDto;
  let categories: ActiveCategoryList;

  try {
    [product, categories] = await Promise.all([
      getAdminProduct(id),
      listAdminCategories({ page: 1, limit: 100 }),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    throw error;
  }

  const createdFlag = Array.isArray(created) ? created[0] : created;
  const successMessage =
    createdFlag === "1"
      ? "Product created. You can now add variants and stock."
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit ${product.name}`}
        description="Update product details, publication status, and variants."
        action={
          <Link
            href="/admin/products"
            className={buttonClassName("secondary")}
          >
            Back to products
          </Link>
        }
      />
      <ProductEditor
        key={product.id}
        product={product}
        categories={categories.items}
        initialSuccessMessage={successMessage}
      />
    </div>
  );
}
