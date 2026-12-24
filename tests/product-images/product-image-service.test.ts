import { beforeEach, describe, expect, mock, test } from "bun:test";
import { Prisma, type ProductImage } from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  ProductImageRepository,
} from "@/lib/product-images/repository";
import type { ProductImageStorage } from "@/lib/product-images/service";

mock.module("server-only", () => ({}));

const {
  cleanupAbandonedProductImageUploads,
  confirmProductImageUpload,
  presignProductImageUpload,
  removeProductImage,
  updateProductImage,
} = await import("@/lib/product-images/service");

const createdAt = new Date("2026-12-21T10:00:00.000Z");
const updatedAt = new Date("2026-12-21T11:00:00.000Z");
const objectKey =
  "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp";

function makeImage(overrides: Partial<ProductImage> = {}): ProductImage {
  return {
    id: "image-1",
    productId: "product-1",
    objectKey,
    altText: "Linen shirt front",
    mimeType: "image/webp",
    sizeBytes: 12345,
    sortOrder: 0,
    isPrimary: true,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("Prisma error", {
    code,
    clientVersion: "test",
  });
}

function createRepository(
  overrides: Partial<ProductImageRepository> = {},
): ProductImageRepository {
  return {
    productExists: async () => true,
    findByObjectKey: async () => null,
    findById: async () => null,
    create: async (data) =>
      makeImage({
        productId: data.productId,
        objectKey: data.objectKey,
        altText: data.altText,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        sortOrder: data.sortOrder ?? 0,
        isPrimary: data.isPrimary,
      }),
    update: async (_id, data) => makeImage(data),
    setPrimary: async (_id, _productId, data) =>
      makeImage({ ...data, isPrimary: true }),
    remove: async () => {},
    listObjectKeys: async () => [],
    ...overrides,
  };
}

function createStorage(
  overrides: Partial<ProductImageStorage> = {},
): ProductImageStorage {
  return {
    createSignedUploadUrl: async (key) => ({
      objectKey: key,
      uploadUrl: `https://example.supabase.co/storage/v1/object/upload/sign/product-images/${key}?token=token`,
      token: "token",
      expiresAt: "2026-12-21T12:00:00.000Z",
    }),
    getObjectInfo: async () => ({
      sizeBytes: 12345,
      mimeType: "image/webp",
    }),
    deleteObject: async () => {},
    deleteObjects: async () => {},
    listObjects: async () => [],
    ...overrides,
  };
}

async function expectApiError(
  promise: Promise<unknown>,
  expected: { code: ApiErrorCode; status: ApiErrorStatus; message: string },
): Promise<void> {
  let caught: unknown;

  try {
    await promise;
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(ApiError);
  const apiError = caught as ApiError;
  expect(apiError.code).toBe(expected.code);
  expect(apiError.status).toBe(expected.status);
  expect(apiError.message).toBe(expected.message);
}

beforeEach(() => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "test-secret-key";
  process.env.SUPABASE_STORAGE_BUCKET = "product-images";
});

describe("presignProductImageUpload", () => {
  test("rejects a missing product before creating an upload URL", async () => {
    let storageCalled = false;
    const storage = createStorage({
      createSignedUploadUrl: async () => {
        storageCalled = true;
        throw new Error("should not be called");
      },
    });

    await expectApiError(
      presignProductImageUpload(
        {
          productId: "missing",
          mimeType: "image/webp",
          sizeBytes: 12345,
        },
        createRepository({ productExists: async () => false }),
        storage,
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product not found.",
      },
    );
    expect(storageCalled).toBe(false);
  });

  test("generates a unique object key and returns signed upload details", async () => {
    const generatedKeys: string[] = [];
    const storage = createStorage({
      createSignedUploadUrl: async (key) => {
        generatedKeys.push(key);
        return {
          objectKey: key,
          uploadUrl: `https://example.supabase.co/upload/${key}`,
          token: "upload-token",
          expiresAt: "2026-12-21T12:00:00.000Z",
        };
      },
    });

    const first = await presignProductImageUpload(
      {
        productId: "product-1",
        mimeType: "image/webp",
        sizeBytes: 12345,
      },
      createRepository(),
      storage,
    );
    const second = await presignProductImageUpload(
      {
        productId: "product-1",
        mimeType: "image/webp",
        sizeBytes: 12345,
      },
      createRepository(),
      storage,
    );

    expect(generatedKeys).toHaveLength(2);
    expect(generatedKeys[0]).toMatch(
      /^products\/[0-9a-f-]{36}\.webp$/,
    );
    expect(generatedKeys[0]).not.toBe(generatedKeys[1]);
    expect(first).toEqual({
      objectKey: generatedKeys[0],
      uploadUrl: `https://example.supabase.co/upload/${generatedKeys[0]}`,
      token: "upload-token",
      expiresAt: "2026-12-21T12:00:00.000Z",
    });
    expect(second.objectKey).toBe(generatedKeys[1]);
  });

  test("maps storage failures to service unavailable", async () => {
    await expectApiError(
      presignProductImageUpload(
        {
          productId: "product-1",
          mimeType: "image/png",
          sizeBytes: 12345,
        },
        createRepository(),
        createStorage({
          createSignedUploadUrl: async () => {
            throw new Error("Storage offline");
          },
        }),
      ),
      {
        code: "SERVICE_UNAVAILABLE",
        status: 503,
        message:
          "Image storage is temporarily unavailable. Please try again.",
      },
    );
  });
});

describe("confirmProductImageUpload", () => {
  test("rejects an object key that was not generated by the server", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey: "../other-product/image.webp",
        },
        createRepository(),
        createStorage(),
      ),
      {
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The request is invalid.",
      },
    );
  });

  test("rejects a missing product", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "missing",
          objectKey,
        },
        createRepository({ productExists: async () => false }),
        createStorage(),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product not found.",
      },
    );
  });

  test("rejects duplicate confirmation of the same object", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey,
        },
        createRepository({
          findByObjectKey: async () => makeImage(),
        }),
        createStorage(),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "This uploaded image has already been confirmed.",
      },
    );
  });

  test("rejects confirmation when the uploaded object is missing", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey,
        },
        createRepository(),
        createStorage({
          getObjectInfo: async () => null,
        }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message:
          "Uploaded image was not found in storage. Upload the file before confirming.",
      },
    );
  });

  test("rejects uploaded files with an unsupported MIME type", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey,
        },
        createRepository(),
        createStorage({
          getObjectInfo: async () => ({
            sizeBytes: 12345,
            mimeType: "image/svg+xml",
          }),
        }),
      ),
      {
        code: "UNSUPPORTED_MEDIA_TYPE",
        status: 415,
        message: "Uploaded file must be a JPEG, PNG, WebP, or AVIF image.",
      },
    );
  });

  test("rejects uploaded files that exceed the size limit", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey,
        },
        createRepository(),
        createStorage({
          getObjectInfo: async () => ({
            sizeBytes: 5 * 1024 * 1024 + 1,
            mimeType: "image/webp",
          }),
        }),
      ),
      {
        code: "PAYLOAD_TOO_LARGE",
        status: 413,
        message: "Uploaded image must be at most 5242880 bytes.",
      },
    );
  });

  test("rejects an object key whose extension does not match the file type", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey,
        },
        createRepository(),
        createStorage({
          getObjectInfo: async () => ({
            sizeBytes: 12345,
            mimeType: "image/png",
          }),
        }),
      ),
      {
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The request is invalid.",
      },
    );
  });

  test("persists verified storage metadata and returns the public URL", async () => {
    let received: unknown;
    const repository = createRepository({
      create: async (data) => {
        received = data;
        return makeImage({
          productId: data.productId,
          objectKey: data.objectKey,
          altText: data.altText,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          sortOrder: data.sortOrder ?? 0,
          isPrimary: data.isPrimary,
        });
      },
    });

    const image = await confirmProductImageUpload(
      {
        productId: "product-1",
        objectKey,
        altText: " Linen shirt front ",
        sortOrder: 2,
        isPrimary: true,
      },
      repository,
      createStorage({
        getObjectInfo: async () => ({
          sizeBytes: 12345,
          mimeType: "image/webp",
        }),
      }),
    );

    expect(received).toEqual({
      productId: "product-1",
      objectKey,
      altText: " Linen shirt front ",
      mimeType: "image/webp",
      sizeBytes: 12345,
      sortOrder: 2,
      isPrimary: true,
    });
    expect(image).toEqual({
      id: "image-1",
      productId: "product-1",
      objectKey,
      publicUrl: `https://example.supabase.co/storage/v1/object/public/product-images/${objectKey}`,
      altText: " Linen shirt front ",
      mimeType: "image/webp",
      sizeBytes: 12345,
      sortOrder: 2,
      isPrimary: true,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T11:00:00.000Z",
    });
  });

  test("maps duplicate object key writes to conflict", async () => {
    await expectApiError(
      confirmProductImageUpload(
        {
          productId: "product-1",
          objectKey,
        },
        createRepository({
          create: async () => {
            throw prismaError("P2002");
          },
        }),
        createStorage(),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "This uploaded image has already been confirmed.",
      },
    );
  });
});

describe("updateProductImage", () => {
  test("rejects a missing image", async () => {
    await expectApiError(
      updateProductImage("missing", { altText: "Updated" }, createRepository()),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product image not found.",
      },
    );
  });

  test("updates metadata without changing primary selection", async () => {
    let received: unknown;
    const repository = createRepository({
      findById: async () => makeImage(),
      update: async (_id, data) => {
        received = data;
        return makeImage(data);
      },
    });

    const image = await updateProductImage(
      "image-1",
      { altText: "Updated alt", sortOrder: 4 },
      repository,
    );

    expect(received).toEqual({ altText: "Updated alt", sortOrder: 4 });
    expect(image.altText).toBe("Updated alt");
    expect(image.sortOrder).toBe(4);
  });

  test("sets the selected image as the product primary image", async () => {
    let received: unknown;
    const repository = createRepository({
      findById: async () => makeImage({ isPrimary: false }),
      setPrimary: async (_id, productId, data) => {
        received = { productId, data };
        return makeImage({ ...data, isPrimary: true });
      },
    });

    const image = await updateProductImage(
      "image-1",
      { isPrimary: true, altText: "Primary alt" },
      repository,
    );

    expect(received).toEqual({
      productId: "product-1",
      data: { altText: "Primary alt" },
    });
    expect(image.isPrimary).toBe(true);
  });
});

describe("removeProductImage", () => {
  test("rejects a missing image", async () => {
    await expectApiError(
      removeProductImage("missing", createRepository(), createStorage()),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product image not found.",
      },
    );
  });

  test("keeps metadata when object deletion fails", async () => {
    let metadataRemoved = false;
    const repository = createRepository({
      findById: async () => makeImage(),
      remove: async () => {
        metadataRemoved = true;
      },
    });

    await expectApiError(
      removeProductImage(
        "image-1",
        repository,
        createStorage({
          deleteObject: async () => {
            throw new Error("Storage offline");
          },
        }),
      ),
      {
        code: "SERVICE_UNAVAILABLE",
        status: 503,
        message:
          "Image storage is temporarily unavailable. Please try again.",
      },
    );
    expect(metadataRemoved).toBe(false);
  });

  test("deletes the stored object before removing metadata", async () => {
    const calls: string[] = [];
    const repository = createRepository({
      findById: async () => makeImage(),
      remove: async () => {
        calls.push("metadata");
      },
    });
    const storage = createStorage({
      deleteObject: async (key) => {
        calls.push(`storage:${key}`);
      },
    });

    await removeProductImage("image-1", repository, storage);

    expect(calls).toEqual([`storage:${objectKey}`, "metadata"]);
  });
});

describe("cleanupAbandonedProductImageUploads", () => {
  test("deletes only stale unreferenced generated objects", async () => {
    const now = new Date("2026-12-24T12:00:00.000Z");
    const staleKey =
      "products/11111111-1111-4111-8111-111111111111.webp";
    const recentKey =
      "products/22222222-2222-4222-8222-222222222222.webp";
    const referencedKey =
      "products/33333333-3333-4333-8333-333333333333.webp";
    const deletedBatches: string[][] = [];

    const result = await cleanupAbandonedProductImageUploads(
      { now, graceMs: 24 * 60 * 60 * 1000 },
      createRepository({
        listObjectKeys: async () => [referencedKey],
      }),
      createStorage({
        listObjects: async () => [
          {
            objectKey: staleKey,
            createdAt: new Date("2026-12-22T12:00:00.000Z"),
          },
          {
            objectKey: recentKey,
            createdAt: new Date("2026-12-24T11:00:00.000Z"),
          },
          {
            objectKey: referencedKey,
            createdAt: new Date("2026-12-20T12:00:00.000Z"),
          },
          {
            objectKey: "products/manual-file.webp",
            createdAt: new Date("2026-12-20T12:00:00.000Z"),
          },
        ],
        deleteObjects: async (keys) => {
          deletedBatches.push(keys);
        },
      }),
    );

    expect(result).toEqual({ deletedCount: 1 });
    expect(deletedBatches).toEqual([[staleKey]]);
  });

  test("maps storage failures to service unavailable", async () => {
    await expectApiError(
      cleanupAbandonedProductImageUploads(
        {},
        createRepository(),
        createStorage({
          listObjects: async () => {
            throw new Error("Storage offline");
          },
        }),
      ),
      {
        code: "SERVICE_UNAVAILABLE",
        status: 503,
        message:
          "Image storage is temporarily unavailable. Please try again.",
      },
    );
  });
});
