import type {
  ProductVariantDto,
} from "@/lib/products/service";

export type ProductColorOption = {
  name: string;
  code: string | null;
};

export type VariantSelection = {
  colorName: string;
  size: string;
};

function getActiveVariants(
  variants: ProductVariantDto[],
): ProductVariantDto[] {
  return variants.filter((variant) => variant.isActive);
}

export function isVariantAvailable(variant: ProductVariantDto): boolean {
  return variant.isActive && variant.stockQuantity > 0;
}

export function getProductColorOptions(
  variants: ProductVariantDto[],
): ProductColorOption[] {
  const colors = new Map<string, ProductColorOption>();

  for (const variant of getActiveVariants(variants)) {
    const existing = colors.get(variant.colorName);

    if (!existing) {
      colors.set(variant.colorName, {
        name: variant.colorName,
        code: variant.colorCode,
      });
    } else if (!existing.code && variant.colorCode) {
      colors.set(variant.colorName, {
        name: existing.name,
        code: variant.colorCode,
      });
    }
  }

  return Array.from(colors.values());
}

export function getProductSizeOptions(
  variants: ProductVariantDto[],
): string[] {
  const sizes = new Set<string>();

  for (const variant of getActiveVariants(variants)) {
    sizes.add(variant.size);
  }

  return Array.from(sizes);
}

export function findVariantForSelection(
  variants: ProductVariantDto[],
  selection: VariantSelection | null,
): ProductVariantDto | null {
  if (!selection) {
    return null;
  }

  return (
    getActiveVariants(variants).find(
      (variant) =>
        variant.colorName === selection.colorName &&
        variant.size === selection.size,
    ) ?? null
  );
}

export function getInitialVariantSelection(
  variants: ProductVariantDto[],
): VariantSelection | null {
  const activeVariants = getActiveVariants(variants);

  if (activeVariants.length === 0) {
    return null;
  }

  const preferred =
    activeVariants.find((variant) => variant.stockQuantity > 0) ??
    activeVariants[0];

  return {
    colorName: preferred.colorName,
    size: preferred.size,
  };
}

export function getSizeSelectionForColor(
  variants: ProductVariantDto[],
  colorName: string,
  preferredSize?: string,
): VariantSelection | null {
  const colorVariants = getActiveVariants(variants).filter(
    (variant) => variant.colorName === colorName,
  );

  if (colorVariants.length === 0) {
    return null;
  }

  const preferred =
    (preferredSize
      ? colorVariants.find(
          (variant) =>
            variant.size === preferredSize &&
            isVariantAvailable(variant),
        )
      : undefined) ??
    colorVariants.find(isVariantAvailable) ??
    colorVariants.find((variant) => variant.size === preferredSize) ??
    colorVariants[0];

  return {
    colorName,
    size: preferred.size,
  };
}
