import { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  toProductImageDto,
  type ProductImageDto,
} from "@/lib/product-images/dto";
import {
  MAX_PRODUCT_IMAGE_SIZE_BYTES,
  generateProductImageObjectKey,
  isProductImageMimeType,
  isValidProductImageObjectKey,
  objectKeyMatchesMimeType,
} from "@/lib/product-images/object-key";
import {
  productImageRepository,
  type ProductImageRepository,
} from "@/lib/product-images/repository";
import type {
  ConfirmProductImageUploadInput,
  PresignProductImageUploadInput,
  UpdateProductImageInput,
} from "@/lib/product-images/schemas";
import {
  createProductImageSignedUploadUrl,
  deleteProductImageObject,
  deleteProductImageObjects,
  getProductImageObjectInfo,
  listProductImageObjects,
  type SignedProductImageUpload,
  type StoredProductImageInfo,
  type StoredProductImageObject,
} from "@/lib/storage/service";

export type ProductImageStorage = {
  createSignedUploadUrl(objectKey: string): Promise<SignedProductImageUpload>;
  getObjectInfo(objectKey: string): Promise<StoredProductImageInfo | null>;
  deleteObject(objectKey: string): Promise<void>;
  deleteObjects(objectKeys: string[]): Promise<void>;
  listObjects(prefix?: string): Promise<StoredProductImageObject[]>;
};

const productImageStorage: ProductImageStorage = {
  createSignedUploadUrl: createProductImageSignedUploadUrl,
  getObjectInfo: getProductImageObjectInfo,
  deleteObject: deleteProductImageObject,
  deleteObjects: deleteProductImageObjects,
  listObjects: listProductImageObjects,
};

export const ABANDONED_UPLOAD_GRACE_MS = 24 * 60 * 60 * 1000;
const STORAGE_DELETE_BATCH_SIZE = 100;

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function mapProductImageWriteError(error: unknown): ApiError {
  if (isPrismaErrorCode(error, "P2002")) {
    return ApiError.conflict("This uploaded image has already been confirmed.");
  }

  if (isPrismaErrorCode(error, "P2003")) {
    return ApiError.notFound("Product not found.");
  }

  if (isPrismaErrorCode(error, "P2025")) {
    return ApiError.notFound("Product image not found.");
  }

  throw error;
}

function mapStorageError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  console.error("Product image storage operation failed:", error);

  return new ApiError(
    "SERVICE_UNAVAILABLE",
    "Image storage is temporarily unavailable. Please try again.",
  );
}

export async function presignProductImageUpload(
  input: PresignProductImageUploadInput,
  repository: ProductImageRepository = productImageRepository,
  storage: ProductImageStorage = productImageStorage,
): Promise<SignedProductImageUpload> {
  const productExists = await repository.productExists(input.productId);

  if (!productExists) {
    throw ApiError.notFound("Product not found.");
  }

  const objectKey = generateProductImageObjectKey(input.mimeType);

  if (!isValidProductImageObjectKey(objectKey)) {
    throw new Error("Generated product image object key is invalid.");
  }

  try {
    return await storage.createSignedUploadUrl(objectKey);
  } catch (error) {
    throw mapStorageError(error);
  }
}

export async function confirmProductImageUpload(
  input: ConfirmProductImageUploadInput,
  repository: ProductImageRepository = productImageRepository,
  storage: ProductImageStorage = productImageStorage,
): Promise<ProductImageDto> {
  if (!isValidProductImageObjectKey(input.objectKey)) {
    throw ApiError.validation([
      {
        field: "objectKey",
        message: "Object key must be a generated product image key.",
      },
    ]);
  }

  const productExists = await repository.productExists(input.productId);

  if (!productExists) {
    throw ApiError.notFound("Product not found.");
  }

  const existingImage = await repository.findByObjectKey(input.objectKey);

  if (existingImage) {
    throw ApiError.conflict("This uploaded image has already been confirmed.");
  }

  let storedObject: StoredProductImageInfo | null;

  try {
    storedObject = await storage.getObjectInfo(input.objectKey);
  } catch (error) {
    throw mapStorageError(error);
  }

  if (!storedObject) {
    throw ApiError.notFound(
      "Uploaded image was not found in storage. Upload the file before confirming.",
    );
  }

  if (!storedObject.mimeType || !isProductImageMimeType(storedObject.mimeType)) {
    throw new ApiError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Uploaded file must be a JPEG, PNG, WebP, or AVIF image.",
    );
  }

  if (storedObject.sizeBytes === null || storedObject.sizeBytes <= 0) {
    throw ApiError.validation([
      {
        field: "objectKey",
        message: "Uploaded image size could not be verified.",
      },
    ]);
  }

  if (storedObject.sizeBytes > MAX_PRODUCT_IMAGE_SIZE_BYTES) {
    throw new ApiError(
      "PAYLOAD_TOO_LARGE",
      `Uploaded image must be at most ${MAX_PRODUCT_IMAGE_SIZE_BYTES} bytes.`,
    );
  }

  if (!objectKeyMatchesMimeType(input.objectKey, storedObject.mimeType)) {
    throw ApiError.validation([
      {
        field: "objectKey",
        message: "Object key extension does not match the uploaded image type.",
      },
    ]);
  }

  try {
    const image = await repository.create({
      productId: input.productId,
      objectKey: input.objectKey,
      altText: input.altText ?? null,
      mimeType: storedObject.mimeType,
      sizeBytes: storedObject.sizeBytes,
      sortOrder: input.sortOrder,
      isPrimary: input.isPrimary ?? false,
    });

    return toProductImageDto(image);
  } catch (error) {
    throw mapProductImageWriteError(error);
  }
}

export async function updateProductImage(
  id: string,
  input: UpdateProductImageInput,
  repository: ProductImageRepository = productImageRepository,
): Promise<ProductImageDto> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Product image not found.");
  }

  const metadata: Omit<UpdateProductImageInput, "isPrimary"> = {};

  if (input.altText !== undefined) {
    metadata.altText = input.altText;
  }

  if (input.sortOrder !== undefined) {
    metadata.sortOrder = input.sortOrder;
  }

  try {
    const image =
      input.isPrimary === true
        ? await repository.setPrimary(id, existing.productId, metadata)
        : await repository.update(id, {
            ...metadata,
            ...(input.isPrimary !== undefined
              ? { isPrimary: input.isPrimary }
              : {}),
          });

    return toProductImageDto(image);
  } catch (error) {
    throw mapProductImageWriteError(error);
  }
}

export async function removeProductImage(
  id: string,
  repository: ProductImageRepository = productImageRepository,
  storage: ProductImageStorage = productImageStorage,
): Promise<void> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Product image not found.");
  }

  try {
    await storage.deleteObject(existing.objectKey);
  } catch (error) {
    throw mapStorageError(error);
  }

  try {
    await repository.remove(id);
  } catch (error) {
    throw mapProductImageWriteError(error);
  }
}

export type AbandonedUploadCleanupResult = {
  deletedCount: number;
};

export async function cleanupAbandonedProductImageUploads(
  options: { now?: Date; graceMs?: number } = {},
  repository: ProductImageRepository = productImageRepository,
  storage: ProductImageStorage = productImageStorage,
): Promise<AbandonedUploadCleanupResult> {
  const now = options.now ?? new Date();
  const graceMs = options.graceMs ?? ABANDONED_UPLOAD_GRACE_MS;
  const referencedKeys = new Set(await repository.listObjectKeys());
  let storedObjects: StoredProductImageObject[];

  try {
    storedObjects = await storage.listObjects("products");
  } catch (error) {
    throw mapStorageError(error);
  }

  const staleObjectKeys = storedObjects
    .filter(
      (object) =>
        isValidProductImageObjectKey(object.objectKey) &&
        !referencedKeys.has(object.objectKey) &&
        object.createdAt !== null &&
        now.getTime() - object.createdAt.getTime() >= graceMs,
    )
    .map((object) => object.objectKey);

  for (
    let index = 0;
    index < staleObjectKeys.length;
    index += STORAGE_DELETE_BATCH_SIZE
  ) {
    const batch = staleObjectKeys.slice(
      index,
      index + STORAGE_DELETE_BATCH_SIZE,
    );

    try {
      await storage.deleteObjects(batch);
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  return { deletedCount: staleObjectKeys.length };
}
