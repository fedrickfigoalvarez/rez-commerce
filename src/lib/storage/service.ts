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

type EnsureBucketResult = {
  bucket: string;
  created: boolean;
};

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
  const normalizedKey = objectKey.trim();

  if (!normalizedKey) {
    throw new Error("Storage object key is required.");
  }

  const { bucket } = getStorageConfig();
  const { data } = getStorageClient()
    .storage.from(bucket)
    .getPublicUrl(normalizedKey);

  return data.publicUrl;
}
