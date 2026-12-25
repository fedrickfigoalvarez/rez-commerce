import type { ProductImageDto } from "@/lib/product-images/dto";
import { PRODUCT_IMAGE_BUCKET_OPTIONS } from "@/lib/storage/constants";

export type ProductImageFileMetadata = {
  name: string;
  type: string;
  size: number;
};

export type ProductImageOrdering = Pick<
  ProductImageDto,
  "id" | "sortOrder" | "createdAt"
>;

export type ProductImageOrderUpdate = {
  id: string;
  sortOrder: number;
};

export type ProductImageMoveDirection = "up" | "down";

const allowedMimeTypes = new Set<string>(
  PRODUCT_IMAGE_BUCKET_OPTIONS.allowedMimeTypes,
);
const maxFileSizeMb =
  PRODUCT_IMAGE_BUCKET_OPTIONS.fileSizeLimit / (1024 * 1024);

export function validateProductImageFile(
  file: ProductImageFileMetadata,
): string | null {
  if (!allowedMimeTypes.has(file.type)) {
    return "Use a JPEG, PNG, WebP, or AVIF image.";
  }

  if (file.size <= 0) {
    return "The selected file is empty.";
  }

  if (file.size > PRODUCT_IMAGE_BUCKET_OPTIONS.fileSizeLimit) {
    return `Maximum file size is ${maxFileSizeMb} MB.`;
  }

  return null;
}

export function sortProductImages<T extends ProductImageOrdering>(
  images: readonly T[],
): T[] {
  return [...images].sort(
    (left, right) =>
      left.sortOrder - right.sortOrder ||
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id),
  );
}

export function moveProductImage<T extends ProductImageOrdering>(
  images: readonly T[],
  imageId: string,
  direction: ProductImageMoveDirection,
): { orderedImages: T[]; orderUpdates: ProductImageOrderUpdate[] } | null {
  const sorted = sortProductImages(images);
  const currentIndex = sorted.findIndex((image) => image.id === imageId);

  if (currentIndex === -1) {
    return null;
  }

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

  if (targetIndex < 0 || targetIndex >= sorted.length) {
    return null;
  }

  const orderedImages = [...sorted];
  const movedImage = orderedImages[currentIndex];
  const displacedImage = orderedImages[targetIndex];

  if (!movedImage || !displacedImage) {
    return null;
  }

  orderedImages[currentIndex] = displacedImage;
  orderedImages[targetIndex] = movedImage;

  const orderUpdates = orderedImages.flatMap((image, position) =>
    image.sortOrder === position
      ? []
      : [{ id: image.id, sortOrder: position }],
  );

  return { orderedImages, orderUpdates };
}

export function applyProductImageOrderUpdates<T extends ProductImageOrdering>(
  images: readonly T[],
  updates: readonly ProductImageOrderUpdate[],
): T[] {
  const orderByImageId = new Map(
    updates.map((update) => [update.id, update.sortOrder]),
  );

  return sortProductImages(
    images.map((image): T => {
      const sortOrder = orderByImageId.get(image.id);

      return sortOrder === undefined ? image : { ...image, sortOrder };
    }),
  );
}
