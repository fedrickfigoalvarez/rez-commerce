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

type StorageErrorWithStatus = StorageErrorLike & {
  code?: string;
  status?: number;
};

type SignedUploadResult = {
  data: { signedUrl: string; token: string; path: string } | null;
  error: StorageErrorLike | null;
};

type ObjectInfoResult = {
  data: { size?: number; contentType?: string } | null;
  error: StorageErrorWithStatus | null;
};

type RemoveResult = {
  data: unknown[] | null;
  error: StorageErrorLike | null;
};

type ListResult = {
  data: Array<{
    id: string | null;
    name: string;
    created_at: string | null;
  }>;
  error: StorageErrorLike | null;
};

let listBucketsResult: ListBucketsResult;
let createBucketResult: CreateBucketResult;
let updateBucketResult: { data: { message: string } | null; error: StorageErrorLike | null };
let getBucketResult: GetBucketResult;
let signedUploadResult: SignedUploadResult;
let objectInfoResult: ObjectInfoResult;
let removeResult: RemoveResult;
let listResult: ListResult;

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
const signedUploadCalls: Array<{ bucket: string; objectKey: string }> = [];
const objectInfoCalls: Array<{ bucket: string; objectKey: string }> = [];
const removeCalls: Array<{ bucket: string; objectKeys: string[] }> = [];
const listCalls: Array<{
  bucket: string;
  prefix: string | undefined;
  options: { limit?: number; offset?: number } | undefined;
}> = [];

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
      createSignedUploadUrl: async (objectKey: string) => {
        signedUploadCalls.push({ bucket, objectKey });
        return signedUploadResult;
      },
      info: async (objectKey: string) => {
        objectInfoCalls.push({ bucket, objectKey });
        return objectInfoResult;
      },
      remove: async (objectKeys: string[]) => {
        removeCalls.push({ bucket, objectKeys });
        return removeResult;
      },
      list: async (
        prefix?: string,
        options?: { limit?: number; offset?: number },
      ) => {
        listCalls.push({ bucket, prefix, options });
        return listResult;
      },
    }),
  },
};

mock.module("server-only", () => ({}));
mock.module("@/lib/storage/client", () => ({
  getStorageClient: () => mockClient,
}));

const {
  createProductImageSignedUploadUrl,
  deleteProductImageObject,
  deleteProductImageObjects,
  ensureProductImageBucket,
  getProductImageObjectInfo,
  getProductImagePublicUrl,
  listProductImageObjects,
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
  signedUploadResult = {
    data: {
      signedUrl:
        "https://example.supabase.co/storage/v1/object/upload/sign/product-images/products/image.webp?token=upload-token",
      token: "upload-token",
      path: "products/image.webp",
    },
    error: null,
  };
  objectInfoResult = {
    data: {
      size: 12345,
      contentType: "image/webp",
    },
    error: null,
  };
  removeResult = { data: [], error: null };
  listResult = { data: [], error: null };

  listBucketsCalls.length = 0;
  createBucketCalls.length = 0;
  updateBucketCalls.length = 0;
  getBucketCalls.length = 0;
  getPublicUrlCalls.length = 0;
  signedUploadCalls.length = 0;
  objectInfoCalls.length = 0;
  removeCalls.length = 0;
  listCalls.length = 0;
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

describe("createProductImageSignedUploadUrl", () => {
  test("creates a signed upload URL for the trimmed object key", async () => {
    const before = Date.now();
    const result = await createProductImageSignedUploadUrl(
      " products/image.webp ",
    );
    const after = Date.now();

    expect(result.objectKey).toBe("products/image.webp");
    expect(result.uploadUrl).toBe(
      "https://example.supabase.co/storage/v1/object/upload/sign/product-images/products/image.webp?token=upload-token",
    );
    expect(result.token).toBe("upload-token");
    expect(Date.parse(result.expiresAt)).toBeGreaterThanOrEqual(
      before + 2 * 60 * 60 * 1000,
    );
    expect(Date.parse(result.expiresAt)).toBeLessThanOrEqual(
      after + 2 * 60 * 60 * 1000,
    );
    expect(signedUploadCalls).toEqual([
      { bucket: "product-images", objectKey: "products/image.webp" },
    ]);
  });

  test("reports signed upload URL failures", async () => {
    signedUploadResult = {
      data: null,
      error: { message: "Permission denied" },
    };

    await expect(
      createProductImageSignedUploadUrl("products/image.webp"),
    ).rejects.toThrow("Failed to create signed upload URL: Permission denied");
  });
});

describe("getProductImageObjectInfo", () => {
  test("returns stored object metadata", async () => {
    const result = await getProductImageObjectInfo("products/image.webp");

    expect(result).toEqual({
      sizeBytes: 12345,
      mimeType: "image/webp",
    });
    expect(objectInfoCalls).toEqual([
      { bucket: "product-images", objectKey: "products/image.webp" },
    ]);
  });

  test("returns null when the object does not exist", async () => {
    objectInfoResult = {
      data: null,
      error: { message: "Object not found", status: 404 },
    };

    await expect(
      getProductImageObjectInfo("products/missing.webp"),
    ).resolves.toBeNull();
  });

  test("reports other metadata failures", async () => {
    objectInfoResult = {
      data: null,
      error: { message: "Invalid API key", status: 401 },
    };

    await expect(
      getProductImageObjectInfo("products/image.webp"),
    ).rejects.toThrow(
      "Failed to read uploaded image metadata: Invalid API key",
    );
  });
});

describe("deleteProductImageObject", () => {
  test("deletes the configured object", async () => {
    await deleteProductImageObject(" products/image.webp ");

    expect(removeCalls).toEqual([
      { bucket: "product-images", objectKeys: ["products/image.webp"] },
    ]);
  });

  test("reports deletion failures", async () => {
    removeResult = {
      data: null,
      error: { message: "Permission denied" },
    };

    await expect(
      deleteProductImageObject("products/image.webp"),
    ).rejects.toThrow(
      "Failed to delete product image object: Permission denied",
    );
  });

  test("skips empty batch deletions", async () => {
    await deleteProductImageObjects([]);

    expect(removeCalls).toHaveLength(0);
  });
});

describe("listProductImageObjects", () => {
  test("maps stored files and skips folder entries", async () => {
    listResult = {
      data: [
        {
          id: null,
          name: "nested",
          created_at: null,
        },
        {
          id: "object-1",
          name: "image.webp",
          created_at: "2026-12-20T10:00:00.000Z",
        },
      ],
      error: null,
    };

    const result = await listProductImageObjects("products");

    expect(result).toEqual([
      {
        objectKey: "products/image.webp",
        createdAt: new Date("2026-12-20T10:00:00.000Z"),
      },
    ]);
    expect(listCalls).toEqual([
      {
        bucket: "product-images",
        prefix: "products",
        options: { limit: 100, offset: 0 },
      },
    ]);
  });

  test("reports listing failures", async () => {
    listResult = {
      data: [],
      error: { message: "Permission denied" },
    };

    await expect(listProductImageObjects("products")).rejects.toThrow(
      "Failed to list product image objects: Permission denied",
    );
  });
});
