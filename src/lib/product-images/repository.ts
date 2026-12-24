import type { ProductImage } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type ProductImageCreateData = {
  productId: string;
  objectKey: string;
  altText: string | null;
  mimeType: string;
  sizeBytes: number;
  sortOrder?: number;
  isPrimary: boolean;
};

export type ProductImageUpdateData = Partial<{
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
}>;

export type ProductImageRepository = {
  productExists(productId: string): Promise<boolean>;
  findByObjectKey(objectKey: string): Promise<ProductImage | null>;
  findById(id: string): Promise<ProductImage | null>;
  create(data: ProductImageCreateData): Promise<ProductImage>;
  update(id: string, data: ProductImageUpdateData): Promise<ProductImage>;
  setPrimary(
    id: string,
    productId: string,
    data: Omit<ProductImageUpdateData, "isPrimary">,
  ): Promise<ProductImage>;
  remove(id: string): Promise<void>;
  listObjectKeys(): Promise<string[]>;
};

const imageOrderBy = [
  { sortOrder: "asc" as const },
  { createdAt: "asc" as const },
  { id: "asc" as const },
];

export const productImageRepository: ProductImageRepository = {
  async productExists(productId) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });

    return product !== null;
  },

  findByObjectKey(objectKey) {
    return prisma.productImage.findUnique({
      where: { objectKey },
    });
  },

  findById(id) {
    return prisma.productImage.findUnique({
      where: { id },
    });
  },

  create(data) {
    return prisma.$transaction(async (transaction) => {
      const aggregate = await transaction.productImage.aggregate({
        where: { productId: data.productId },
        _count: { _all: true },
        _max: { sortOrder: true },
      });
      const shouldBePrimary = data.isPrimary || aggregate._count._all === 0;
      const sortOrder =
        data.sortOrder ??
        (aggregate._max.sortOrder === null
          ? 0
          : aggregate._max.sortOrder + 1);

      if (shouldBePrimary) {
        await transaction.productImage.updateMany({
          where: { productId: data.productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return transaction.productImage.create({
        data: {
          productId: data.productId,
          objectKey: data.objectKey,
          altText: data.altText,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          sortOrder,
          isPrimary: shouldBePrimary,
        },
      });
    });
  },

  update(id, data) {
    return prisma.productImage.update({
      where: { id },
      data,
    });
  },

  setPrimary(id, productId, data) {
    return prisma.$transaction(async (transaction) => {
      await transaction.productImage.updateMany({
        where: { productId, isPrimary: true },
        data: { isPrimary: false },
      });

      return transaction.productImage.update({
        where: { id },
        data: { ...data, isPrimary: true },
      });
    });
  },

  remove(id) {
    return prisma.$transaction(async (transaction) => {
      const deleted = await transaction.productImage.delete({
        where: { id },
      });

      if (deleted.isPrimary) {
        const nextImage = await transaction.productImage.findFirst({
          where: { productId: deleted.productId },
          orderBy: imageOrderBy,
        });

        if (nextImage) {
          await transaction.productImage.update({
            where: { id: nextImage.id },
            data: { isPrimary: true },
          });
        }
      }
    });
  },

  async listObjectKeys() {
    const images = await prisma.productImage.findMany({
      select: { objectKey: true },
    });

    return images.map((image) => image.objectKey);
  },
};
