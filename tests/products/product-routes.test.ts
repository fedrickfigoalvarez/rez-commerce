import { beforeEach, describe, expect, mock, test } from "bun:test";

type GuardMode = "admin" | "unauthenticated" | "forbidden";

let guardMode: GuardMode = "admin";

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

const productsRoute = await import("@/app/api/v1/products/route");
const bestSellingProductsRoute = await import(
  "@/app/api/v1/products/best-selling/route"
);
const productIdRoute = await import("@/app/api/v1/products/[id]/route");
const adminProductsRoute = await import("@/app/api/v1/admin/products/route");
const adminProductIdRoute = await import(
  "@/app/api/v1/admin/products/[id]/route"
);
const productVariantsRoute = await import(
  "@/app/api/v1/products/[id]/variants/route"
);
const variantIdRoute = await import("@/app/api/v1/variants/[id]/route");

const validProductBody = {
  categoryId: "category-1",
  name: "Linen Shirt",
  slug: "linen-shirt",
  basePrice: 249000,
};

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
});

describe("product routes validation", () => {
  test("rejects invalid list query parameters before calling the service", async () => {
    const response = await productsRoute.GET(
      new Request("http://localhost/api/v1/products?sortBy=status"),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("query.sortBy");
  });

  test("rejects invalid best-selling pagination parameters", async () => {
    const response = await bestSellingProductsRoute.GET(
      new Request("http://localhost/api/v1/products/best-selling?limit=101"),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("query.limit");
  });

  test("rejects an empty product detail identifier", async () => {
    const response = await productIdRoute.GET(new Request("http://localhost"), {
      params: Promise.resolve({ id: " " }),
    });

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
  });

  test("rejects invalid create bodies for authenticated admins", async () => {
    const response = await productsRoute.POST(
      jsonRequest("http://localhost/api/v1/products", "POST", {
        ...validProductBody,
        basePrice: -1,
      }),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.basePrice");
  });

  test("rejects empty update bodies for authenticated admins", async () => {
    const response = await productIdRoute.PATCH(
      jsonRequest("http://localhost/api/v1/products/product-1", "PATCH", {}),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
  });
});

describe("product route authorization", () => {
  test("rejects unauthenticated product creation", async () => {
    guardMode = "unauthenticated";
    const response = await productsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products",
        "POST",
        validProductBody,
      ),
    );

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
  });

  test("rejects non-admin product creation", async () => {
    guardMode = "forbidden";
    const response = await productsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products",
        "POST",
        validProductBody,
      ),
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
  });

  test("requires admin authorization before parsing product updates", async () => {
    guardMode = "forbidden";
    const response = await productIdRoute.PATCH(
      jsonRequest("http://localhost/api/v1/products/product-1", "PATCH", {}),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
  });

  test("rejects unauthenticated product archival", async () => {
    guardMode = "unauthenticated";
    const response = await productIdRoute.DELETE(
      new Request("http://localhost/api/v1/products/product-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
  });

  test("rejects unauthenticated admin product listings", async () => {
    guardMode = "unauthenticated";
    const response = await adminProductsRoute.GET(
      new Request("http://localhost/api/v1/admin/products"),
    );

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
  });

  test("rejects non-admin admin product detail requests", async () => {
    guardMode = "forbidden";
    const response = await adminProductIdRoute.GET(
      new Request("http://localhost/api/v1/admin/products/product-1"),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
  });

  test("rejects non-admin variant creation", async () => {
    guardMode = "forbidden";
    const response = await productVariantsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/variants",
        "POST",
        {
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
        },
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
  });

  test("rejects invalid variant payloads for admins", async () => {
    const response = await productVariantsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/variants",
        "POST",
        {
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
          stockQuantity: -1,
        },
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.stockQuantity");
  });

  test("rejects non-admin variant updates and unauthenticated variant archival", async () => {
    guardMode = "forbidden";
    const updateResponse = await variantIdRoute.PATCH(
      jsonRequest("http://localhost/api/v1/variants/variant-1", "PATCH", {
        stockQuantity: 4,
      }),
      { params: Promise.resolve({ id: "variant-1" }) },
    );

    expect(updateResponse.status).toBe(403);
    expect((await readError(updateResponse)).error.code).toBe("FORBIDDEN");

    guardMode = "unauthenticated";
    const deleteResponse = await variantIdRoute.DELETE(
      new Request("http://localhost/api/v1/variants/variant-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "variant-1" }) },
    );

    expect(deleteResponse.status).toBe(401);
    expect((await readError(deleteResponse)).error.code).toBe("UNAUTHENTICATED");
  });
});
