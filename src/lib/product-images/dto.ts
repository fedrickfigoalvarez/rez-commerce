import type { ProductImage } from "@/generated/prisma/client";
import { getProductImagePublicUrl } from "@/lib/storage/service";

export type ProductImageDto = {
  id: string;
  productId: string;
  objectKey: string;
  publicUrl: string;
  altText: string | null;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
};

export function toProductImageDto(image: ProductImage): ProductImageDto {
  return {
    id: image.id,
    productId: image.productId,
    objectKey: image.objectKey,
    publicUrl: getProductImagePublicUrl(image.objectKey),
    altText: image.altText,
    mimeType: image.mimeType,
    sizeBytes: image.sizeBytes,
    sortOrder: image.sortOrder,
    isPrimary: image.isPrimary,
    createdAt: image.createdAt.toISOString(),
    updatedAt: image.updatedAt.toISOString(),
  };
}
