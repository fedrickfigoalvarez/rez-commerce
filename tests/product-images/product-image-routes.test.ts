import { beforeEach, describe, expect, mock, test } from "bun:test";

type GuardMode = "admin" | "unauthenticated" | "forbidden";

let guardMode: GuardMode = "admin";
const repositoryCalls: Array<{ name: string; args: unknown[] }> = [];

const productImage = {
  id: "image-1",
  productId: "product-1",
  objectKey:
    "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp",
  altText: "Linen shirt",
  mimeType: "image/webp",
  sizeBytes: 12345,
  sortOrder: 0,
  isPrimary: true,
  createdAt: new Date("2026-12-21T10:00:00.000Z"),
  updatedAt: new Date("2026-12-21T11:00:00.000Z"),
};

function guardError(
  code: "UNAUTHENTICATED" | "FORBIDDEN",
  message: string,
): Error {
  const error = new Error(message);
  error.name = "AuthGuardError";
  Object.assign(error, { code });
  return error;
}

mock.module("server-only", () => ({}));

mock.module("@/lib/auth/guards", () => ({
  requireRequestAdmin: async () => {
    if (guardMode === "unauthenticated") {
      throw guardError("UNAUTHENTICATED", "Authentication is required.");
    }

    if (guardMode === "forbidden") {
      throw guardError("FORBIDDEN", "Admin access is required.");
    }

    return {
      id: "admin-1",
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    };
  },
}));

mock.module("@/lib/product-images/repository", () => ({
  productImageRepository: {
    productExists: async (productId: string) => {
      repositoryCalls.push({ name: "productExists", args: [productId] });
      return productId === "product-1";
    },
    findByObjectKey: async (objectKey: string) => {
      repositoryCalls.push({ name: "findByObjectKey", args: [objectKey] });
      return null;
    },
    findById: async (id: string) => {
      repositoryCalls.push({ name: "findById", args: [id] });
      return id === "image-1" ? productImage : null;
    },
    create: async (data: unknown) => {
      repositoryCalls.push({ name: "create", args: [data] });
      return productImage;
    },
    update: async (id: string, data: Record<string, unknown>) => {
      repositoryCalls.push({ name: "update", args: [id, data] });
      return { ...productImage, ...data };
    },
    setPrimary: async (
      id: string,
      productId: string,
      data: Record<string, unknown>,
    ) => {
      repositoryCalls.push({
        name: "setPrimary",
        args: [id, productId, data],
      });
      return { ...productImage, ...data, isPrimary: true };
    },
    remove: async (id: string) => {
      repositoryCalls.push({ name: "remove", args: [id] });
    },
    listObjectKeys: async () => [],
  },
}));

const presignRoute = await import(
  "@/app/api/v1/admin/uploads/presign/route"
);
const confirmRoute = await import(
  "@/app/api/v1/admin/uploads/confirm/route"
);
const productImageRoute = await import(
  "@/app/api/v1/admin/product-images/[id]/route"
);

function jsonRequest(url: string, method: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function readError(response: Response) {
  return (await response.json()) as {
    success: false;
    error: {
      code: string;
      details?: Array<{ field: string }>;
    };
  };
}

beforeEach(() => {
  guardMode = "admin";
  repositoryCalls.length = 0;
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "test-secret-key";
  process.env.SUPABASE_STORAGE_BUCKET = "product-images";
});

describe("upload route authorization", () => {
  test("rejects unauthenticated presign requests before validation", async () => {
    guardMode = "unauthenticated";
    const response = await presignRoute.POST(
      jsonRequest("http://localhost/api/v1/admin/uploads/presign", "POST", {}),
    );

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects non-admin confirm requests before validation", async () => {
    guardMode = "forbidden";
    const response = await confirmRoute.POST(
      jsonRequest("http://localhost/api/v1/admin/uploads/confirm", "POST", {}),
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects non-admin image updates and removals", async () => {
    guardMode = "forbidden";
    const patchResponse = await productImageRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/product-images/image-1",
        "PATCH",
        { altText: "Updated" },
      ),
      { params: Promise.resolve({ id: "image-1" }) },
    );
    const deleteResponse = await productImageRoute.DELETE(
      new Request(
        "http://localhost/api/v1/admin/product-images/image-1",
        { method: "DELETE" },
      ),
      { params: Promise.resolve({ id: "image-1" }) },
    );

    expect(patchResponse.status).toBe(403);
    expect(deleteResponse.status).toBe(403);
    expect(repositoryCalls).toHaveLength(0);
  });
});

describe("upload route validation", () => {
  test("rejects invalid presign metadata", async () => {
    const response = await presignRoute.POST(
      jsonRequest("http://localhost/api/v1/admin/uploads/presign", "POST", {
        productId: "product-1",
        mimeType: "image/svg+xml",
        sizeBytes: 12345,
      }),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.mimeType");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects user-supplied confirm object keys", async () => {
    const response = await confirmRoute.POST(
      jsonRequest("http://localhost/api/v1/admin/uploads/confirm", "POST", {
        productId: "product-1",
        objectKey: "../other/image.webp",
      }),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.objectKey");
    expect(repositoryCalls).toHaveLength(0);
  });

  test("rejects empty image update bodies", async () => {
    const response = await productImageRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/product-images/image-1",
        "PATCH",
        {},
      ),
      { params: Promise.resolve({ id: "image-1" }) },
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(repositoryCalls).toHaveLength(0);
  });
});

describe("upload route service responses", () => {
  test("returns not found when the upload product is missing", async () => {
    const response = await presignRoute.POST(
      jsonRequest("http://localhost/api/v1/admin/uploads/presign", "POST", {
        productId: "missing",
        mimeType: "image/webp",
        sizeBytes: 12345,
      }),
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });

  test("returns the updated image with its public URL", async () => {
    const response = await productImageRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/product-images/image-1",
        "PATCH",
        { altText: "Updated", isPrimary: true },
      ),
      { params: Promise.resolve({ id: "image-1" }) },
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      success: true;
      data: { id: string; altText: string; isPrimary: boolean; publicUrl: string };
    };
    expect(body.success).toBe(true);
    expect(body.data.altText).toBe("Updated");
    expect(body.data.isPrimary).toBe(true);
    expect(body.data.publicUrl).toBe(
      `https://example.supabase.co/storage/v1/object/public/product-images/${productImage.objectKey}`,
    );
  });

  test("returns not found when removing a missing image", async () => {
    const response = await productImageRoute.DELETE(
      new Request(
        "http://localhost/api/v1/admin/product-images/missing",
        { method: "DELETE" },
      ),
      { params: Promise.resolve({ id: "missing" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });
});
