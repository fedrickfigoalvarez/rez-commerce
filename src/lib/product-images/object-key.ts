import { PRODUCT_IMAGE_BUCKET_OPTIONS } from "@/lib/storage/constants";

export const PRODUCT_IMAGE_MIME_TYPES =
  PRODUCT_IMAGE_BUCKET_OPTIONS.allowedMimeTypes;

export type ProductImageMimeType =
  (typeof PRODUCT_IMAGE_BUCKET_OPTIONS.allowedMimeTypes)[number];

export const MAX_PRODUCT_IMAGE_SIZE_BYTES =
  PRODUCT_IMAGE_BUCKET_OPTIONS.fileSizeLimit;

const MIME_TYPE_EXTENSIONS: Record<ProductImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const PRODUCT_IMAGE_OBJECT_KEY_PATTERN =
  /^products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/;

export function generateProductImageObjectKey(
  mimeType: ProductImageMimeType,
): string {
  return `products/${crypto.randomUUID()}.${MIME_TYPE_EXTENSIONS[mimeType]}`;
}

export function isValidProductImageObjectKey(objectKey: string): boolean {
  return PRODUCT_IMAGE_OBJECT_KEY_PATTERN.test(objectKey);
}

export function objectKeyMatchesMimeType(
  objectKey: string,
  mimeType: string,
): boolean {
  if (!isProductImageMimeType(mimeType)) {
    return false;
  }

  return objectKey.endsWith(`.${MIME_TYPE_EXTENSIONS[mimeType]}`);
}

export function isProductImageMimeType(
  value: string,
): value is ProductImageMimeType {
  return PRODUCT_IMAGE_MIME_TYPES.some((mimeType) => mimeType === value);
}
