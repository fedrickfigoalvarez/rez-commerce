import { beforeEach, describe, expect, mock, test } from "bun:test";

type StorageErrorLike = { message: string };

type ListBucketsResult = {
  data: Array<{ name: string }> | null;
  error: StorageErrorLike | null;
};

type CreateBucketResult = {
  data: { name: string } | null;
  error: StorageErrorLike | null;
};

type UpdateBucketOptions = {
  public: boolean;
  fileSizeLimit?: number | string | null;
  allowedMimeTypes?: string[] | null;
};

type BucketDetails = {
  id: string;
  name: string;
  public: boolean;
};

type GetBucketResult = {
  data: BucketDetails | null;
  error: StorageErrorLike | null;
};

let listBucketsResult: ListBucketsResult;
let createBucketResult: CreateBucketResult;
let updateBucketResult: { data: { message: string } | null; error: StorageErrorLike | null };
let getBucketResult: GetBucketResult;

const listBucketsCalls: Array<{ search?: string } | undefined> = [];
const createBucketCalls: Array<{
  id: string;
  options: UpdateBucketOptions | undefined;
}> = [];
const updateBucketCalls: Array<{
  id: string;
  options: UpdateBucketOptions;
}> = [];
const getBucketCalls: string[] = [];
const getPublicUrlCalls: Array<{ bucket: string; objectKey: string }> = [];

const mockClient = {
  storage: {
    listBuckets: async (options?: { search?: string }) => {
      listBucketsCalls.push(options);
      return listBucketsResult;
    },
    createBucket: async (id: string, options?: UpdateBucketOptions) => {
      createBucketCalls.push({ id, options });
      return createBucketResult;
    },
    updateBucket: async (id: string, options: UpdateBucketOptions) => {
      updateBucketCalls.push({ id, options });
      return updateBucketResult;
    },
    getBucket: async (id: string) => {
      getBucketCalls.push(id);
      return getBucketResult;
    },
    from: (bucket: string) => ({
      getPublicUrl: (objectKey: string) => {
        getPublicUrlCalls.push({ bucket, objectKey });
        return {
          data: {
            publicUrl: `https://example.supabase.co/storage/v1/object/public/${bucket}/${objectKey}`,
          },
        };
      },
    }),
  },
};

mock.module("server-only", () => ({}));
mock.module("@/lib/storage/client", () => ({
  getStorageClient: () => mockClient,
}));

const {
  ensureProductImageBucket,
  getProductImagePublicUrl,
  verifyStorageBucket,
} = await import("@/lib/storage/service");

beforeEach(() => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "test-secret-key";
  process.env.SUPABASE_STORAGE_BUCKET = "product-images";

  listBucketsResult = { data: [], error: null };
  createBucketResult = { data: { name: "product-images" }, error: null };
  updateBucketResult = { data: { message: "Successfully updated" }, error: null };
  getBucketResult = {
    data: {
      id: "product-images",
      name: "product-images",
      public: true,
    },
    error: null,
  };

  listBucketsCalls.length = 0;
  createBucketCalls.length = 0;
  updateBucketCalls.length = 0;
  getBucketCalls.length = 0;
  getPublicUrlCalls.length = 0;
});

describe("verifyStorageBucket", () => {
  test("returns the configured public bucket", async () => {
    const result = await verifyStorageBucket();

    expect(result).toEqual({
      name: "product-images",
      isPublic: true,
    });
    expect(getBucketCalls).toEqual(["product-images"]);
  });

  test("reports bucket access failures", async () => {
    getBucketResult = {
      data: null,
      error: { message: "Bucket not found" },
    };

    await expect(verifyStorageBucket()).rejects.toThrow(
      'Unable to access Supabase Storage bucket "product-images": Bucket not found',
    );
  });

  test("rejects a private bucket", async () => {
    getBucketResult = {
      data: {
        id: "product-images",
        name: "product-images",
        public: false,
      },
      error: null,
    };

    await expect(verifyStorageBucket()).rejects.toThrow(
      'Supabase Storage bucket "product-images" must be public. Run storage:setup to configure it.',
    );
  });
});

describe("ensureProductImageBucket", () => {
  test("creates a missing public bucket with image upload limits", async () => {
    const result = await ensureProductImageBucket();

    expect(result).toEqual({ bucket: "product-images", created: true });
    expect(listBucketsCalls).toEqual([{ search: "product-images" }]);
    expect(createBucketCalls).toEqual([
      {
        id: "product-images",
        options: {
          public: true,
          fileSizeLimit: 5 * 1024 * 1024,
          allowedMimeTypes: [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/avif",
          ],
        },
      },
    ]);
    expect(updateBucketCalls).toHaveLength(0);
  });

  test("updates an existing bucket to the expected public configuration", async () => {
    listBucketsResult = {
      data: [{ name: "product-images" }],
      error: null,
    };

    const result = await ensureProductImageBucket();

    expect(result).toEqual({ bucket: "product-images", created: false });
    expect(createBucketCalls).toHaveLength(0);
    expect(updateBucketCalls).toEqual([
      {
        id: "product-images",
        options: {
          public: true,
          fileSizeLimit: 5 * 1024 * 1024,
          allowedMimeTypes: [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/avif",
          ],
        },
      },
    ]);
  });

  test("reports bucket listing failures", async () => {
    listBucketsResult = {
      data: null,
      error: { message: "Invalid API key" },
    };

    await expect(ensureProductImageBucket()).rejects.toThrow(
      "Failed to read Supabase Storage buckets: Invalid API key",
    );
  });

  test("reports bucket creation failures", async () => {
    createBucketResult = {
      data: null,
      error: { message: "Permission denied" },
    };

    await expect(ensureProductImageBucket()).rejects.toThrow(
      'Failed to create Supabase Storage bucket "product-images": Permission denied',
    );
  });

  test("reports bucket update failures", async () => {
    listBucketsResult = {
      data: [{ name: "product-images" }],
      error: null,
    };
    updateBucketResult = {
      data: null,
      error: { message: "Permission denied" },
    };

    await expect(ensureProductImageBucket()).rejects.toThrow(
      'Failed to update Supabase Storage bucket "product-images": Permission denied',
    );
  });
});

describe("getProductImagePublicUrl", () => {
  test("builds a public URL for the configured bucket and trimmed object key", () => {
    const publicUrl = getProductImagePublicUrl(" products/shirt/front.webp ");

    expect(publicUrl).toBe(
      "https://example.supabase.co/storage/v1/object/public/product-images/products/shirt/front.webp",
    );
    expect(getPublicUrlCalls).toEqual([
      {
        bucket: "product-images",
        objectKey: "products/shirt/front.webp",
      },
    ]);
  });

  test("rejects an empty object key", () => {
    expect(() => getProductImagePublicUrl(" ")).toThrow(
      "Storage object key is required.",
    );
    expect(getPublicUrlCalls).toHaveLength(0);
  });
});
