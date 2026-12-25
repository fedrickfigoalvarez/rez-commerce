"use client";

import { useState } from "react";
import type { CategoryDto } from "@/lib/categories/service";
import type { ProductDetailDto } from "@/lib/products/service";
import { ProductForm } from "@/components/admin/product-form";
import { ProductImageManager } from "@/components/admin/product-image-manager";
import { VariantEditor } from "@/components/admin/variant-editor";

type ProductEditorProps = {
  product: ProductDetailDto;
  categories: CategoryDto[];
  initialSuccessMessage?: string | null;
};

export function ProductEditor({
  product: initialProduct,
  categories,
  initialSuccessMessage = null,
}: ProductEditorProps) {
  const [product, setProduct] = useState<ProductDetailDto>(initialProduct);

  return (
    <div className="space-y-8">
      <ProductForm
        mode="edit"
        categories={categories}
        initialProduct={product}
        initialSuccessMessage={initialSuccessMessage}
        onSaved={setProduct}
      />
      <ProductImageManager
        productId={product.id}
        initialImages={product.images}
      />
      <VariantEditor
        productId={product.id}
        basePrice={product.basePrice}
        initialVariants={product.variants}
      />
    </div>
  );
}
