import "server-only";
import { getStorageClient } from "@/lib/storage/client";
import {
  PRODUCT_IMAGE_BUCKET_OPTIONS,
  getStorageConfig,
} from "@/lib/storage/config";

export type StorageBucketInfo = {
  name: string;
  isPublic: boolean;
};

export type SignedProductImageUpload = {
  objectKey: string;
  uploadUrl: string;
  token: string;
  expiresAt: string;
};

export type StoredProductImageInfo = {
  sizeBytes: number | null;
  mimeType: string | null;
};

export type StoredProductImageObject = {
  objectKey: string;
  createdAt: Date | null;
};

type EnsureBucketResult = {
  bucket: string;
  created: boolean;
};

const SIGNED_UPLOAD_TTL_MS = 2 * 60 * 60 * 1000;
const STORAGE_LIST_PAGE_SIZE = 100;

function normalizeObjectKey(objectKey: string): string {
  const normalizedKey = objectKey.trim();

  if (!normalizedKey) {
    throw new Error("Storage object key is required.");
  }

  return normalizedKey;
}

function isMissingStorageObjectError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as { code?: unknown; status?: unknown };

  return candidate.code === "NoSuchKey" || candidate.status === 404;
}

function getBucketCreateOrUpdateOptions() {
  return {
    public: PRODUCT_IMAGE_BUCKET_OPTIONS.public,
    fileSizeLimit: PRODUCT_IMAGE_BUCKET_OPTIONS.fileSizeLimit,
    allowedMimeTypes: [...PRODUCT_IMAGE_BUCKET_OPTIONS.allowedMimeTypes],
  };
}

export async function ensureProductImageBucket(): Promise<EnsureBucketResult> {
  const { bucket } = getStorageConfig();
  const { storage } = getStorageClient();
  const options = getBucketCreateOrUpdateOptions();

  const { data: buckets, error: listError } = await storage.listBuckets({
    search: bucket,
  });

  if (listError) {
    throw new Error(
      `Failed to read Supabase Storage buckets: ${listError.message}`,
    );
  }

  const bucketExists = buckets.some((candidate) => candidate.name === bucket);

  if (!bucketExists) {
    const { error } = await storage.createBucket(bucket, options);

    if (error) {
      throw new Error(
        `Failed to create Supabase Storage bucket "${bucket}": ${error.message}`,
      );
    }

    return { bucket, created: true };
  }

  const { error: updateError } = await storage.updateBucket(bucket, options);

  if (updateError) {
    throw new Error(
      `Failed to update Supabase Storage bucket "${bucket}": ${updateError.message}`,
    );
  }

  return { bucket, created: false };
}

export async function verifyStorageBucket(): Promise<StorageBucketInfo> {
  const { bucket } = getStorageConfig();
  const { data, error } = await getStorageClient().storage.getBucket(bucket);

  if (error) {
    throw new Error(
      `Unable to access Supabase Storage bucket "${bucket}": ${error.message}`,
    );
  }

  if (!data.public) {
    throw new Error(
      `Supabase Storage bucket "${bucket}" must be public. Run storage:setup to configure it.`,
    );
  }

  return {
    name: data.name,
    isPublic: data.public,
  };
}

export function getProductImagePublicUrl(objectKey: string): string {
  const normalizedKey = normalizeObjectKey(objectKey);
  const { bucket } = getStorageConfig();
  const { data } = getStorageClient()
    .storage.from(bucket)
    .getPublicUrl(normalizedKey);

  return data.publicUrl;
}

export async function createProductImageSignedUploadUrl(
  objectKey: string,
): Promise<SignedProductImageUpload> {
  const normalizedKey = normalizeObjectKey(objectKey);
  const { bucket } = getStorageConfig();
  const { data, error } = await getStorageClient()
    .storage.from(bucket)
    .createSignedUploadUrl(normalizedKey);

  if (error) {
    throw new Error(
      `Failed to create signed upload URL: ${error.message}`,
    );
  }

  return {
    objectKey: data.path,
    uploadUrl: data.signedUrl,
    token: data.token,
    expiresAt: new Date(Date.now() + SIGNED_UPLOAD_TTL_MS).toISOString(),
  };
}

export async function getProductImageObjectInfo(
  objectKey: string,
): Promise<StoredProductImageInfo | null> {
  const normalizedKey = normalizeObjectKey(objectKey);
  const { bucket } = getStorageConfig();
  const { data, error } = await getStorageClient()
    .storage.from(bucket)
    .info(normalizedKey);

  if (error) {
    if (isMissingStorageObjectError(error)) {
      return null;
    }

    throw new Error(
      `Failed to read uploaded image metadata: ${error.message}`,
    );
  }

  return {
    sizeBytes: typeof data.size === "number" ? data.size : null,
    mimeType: typeof data.contentType === "string" ? data.contentType : null,
  };
}

export async function deleteProductImageObject(
  objectKey: string,
): Promise<void> {
  await deleteProductImageObjects([objectKey]);
}

export async function deleteProductImageObjects(
  objectKeys: string[],
): Promise<void> {
  const normalizedKeys = objectKeys.map(normalizeObjectKey);

  if (normalizedKeys.length === 0) {
    return;
  }

  const { bucket } = getStorageConfig();
  const { error } = await getStorageClient()
    .storage.from(bucket)
    .remove(normalizedKeys);

  if (error) {
    throw new Error(
      `Failed to delete product image object: ${error.message}`,
    );
  }
}

export async function listProductImageObjects(
  prefix = "products",
): Promise<StoredProductImageObject[]> {
  const { bucket } = getStorageConfig();
  const fileApi = getStorageClient().storage.from(bucket);
  const objects: StoredProductImageObject[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await fileApi.list(prefix, {
      limit: STORAGE_LIST_PAGE_SIZE,
      offset,
    });

    if (error) {
      throw new Error(
        `Failed to list product image objects: ${error.message}`,
      );
    }

    for (const entry of data) {
      if (entry.id === null || !entry.name) {
        continue;
      }

      const parsedDate = entry.created_at ? new Date(entry.created_at) : null;
      const createdAt =
        parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

      objects.push({
        objectKey: `${prefix}/${entry.name}`,
        createdAt,
      });
    }

    if (data.length < STORAGE_LIST_PAGE_SIZE) {
      break;
    }

    offset += STORAGE_LIST_PAGE_SIZE;
  }

  return objects;
}
