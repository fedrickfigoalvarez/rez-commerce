import type { ProductVariant } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type VariantWithBasePrice = ProductVariant & {
  product: {
    basePrice: number;
  };
};

export type VariantCreateData = {
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  colorCode: string | null;
  priceAdjustment: number;
  stockQuantity: number;
  isActive: boolean;
};

export type VariantUpdateData = Partial<{
  sku: string;
  size: string;
  colorName: string;
  colorCode: string | null;
  priceAdjustment: number;
  stockQuantity: number;
  isActive: boolean;
}>;

export type VariantRepository = {
  findProductBasePrice(productId: string): Promise<number | null>;
  findById(id: string): Promise<VariantWithBasePrice | null>;
  create(data: VariantCreateData): Promise<VariantWithBasePrice>;
  update(id: string, data: VariantUpdateData): Promise<VariantWithBasePrice>;
};

const productPriceSelect = {
  product: {
    select: {
      basePrice: true,
    },
  },
} as const;

export const variantRepository: VariantRepository = {
  async findProductBasePrice(productId) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { basePrice: true },
    });

    return product?.basePrice ?? null;
  },

  findById(id) {
    return prisma.productVariant.findUnique({
      where: { id },
      include: productPriceSelect,
    });
  },

  create(data) {
    return prisma.productVariant.create({
      data,
      include: productPriceSelect,
    });
  },

  update(id, data) {
    return prisma.productVariant.update({
      where: { id },
      data,
      include: productPriceSelect,
    });
  },
};
