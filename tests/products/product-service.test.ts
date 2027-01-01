import { describe, expect, mock, test } from "bun:test";
import { Prisma } from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  ProductPageParams,
  ProductRepository,
  ProductWithDetails,
  ProductWithSummary,
} from "@/lib/products/repository";

mock.module("server-only", () => ({}));

const {
  archiveProduct,
  createProduct,
  getAdminProduct,
  getPublicProduct,
  listAdminProducts,
  listBestSellingProducts,
  listPublicProducts,
  updateProduct,
} = await import("@/lib/products/service");

const createdAt = new Date("2026-12-21T10:00:00.000Z");
const updatedAt = new Date("2026-12-21T11:00:00.000Z");

const category = {
  id: "category-1",
  name: "Shirts",
  slug: "shirts",
};

function makeProduct(
  overrides: Partial<ProductWithDetails> = {},
): ProductWithDetails {
  return {
    id: "product-1",
    categoryId: "category-1",
    name: "Linen Shirt",
    slug: "linen-shirt",
    description: "Breathable shirt.",
    basePrice: 249000,
    status: "active",
    createdAt,
    updatedAt,
    category,
    variants: [
      {
        id: "variant-1",
        productId: "product-1",
        sku: "LINEN-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: "#D8C3A5",
        priceAdjustment: 10000,
        stockQuantity: 12,
        isActive: true,
        createdAt,
        updatedAt,
      },
    ],
    images: [],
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
  overrides: Partial<ProductRepository> = {},
): ProductRepository {
  return {
    findPublicPage: async () => ({ items: [], total: 0 }),
    findAdminPage: async () => ({ items: [], total: 0 }),
    findBestSellingPublicPage: async () => ({ items: [], total: 0 }),
    findPublishedRatingSummaries: async () => ({}),
    findPublicByIdentifier: async () => null,
    findById: async () => null,
    categoryExists: async () => true,
    create: async (data) =>
      makeProduct({
        ...data,
        status: data.status,
        variants: [],
      }),
    update: async (_id, data) => makeProduct(data),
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

describe("listPublicProducts", () => {
  test("forwards filters, composes pagination, and maps summary DTOs", async () => {
    const findPublicPage = async (params: ProductPageParams) => {
      expect(params).toEqual({
        skip: 10,
        take: 10,
        q: "linen",
        category: "shirts",
        minPrice: 100000,
        maxPrice: 500000,
        size: "M",
        color: "Sand",
        sortBy: "basePrice",
        order: "asc",
      });

      return { items: [makeProduct() as ProductWithSummary], total: 42 };
    };
    const repository = createRepository({ findPublicPage });

    const result = await listPublicProducts(
      {
        page: 2,
        limit: 10,
        q: "linen",
        category: "shirts",
        minPrice: 100000,
        maxPrice: 500000,
        size: "M",
        color: "Sand",
        sortBy: "basePrice",
        order: "asc",
      },
      repository,
    );

    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 42,
      totalPages: 5,
    });
    expect(result.items[0]).toEqual({
      id: "product-1",
      categoryId: "category-1",
      category,
      name: "Linen Shirt",
      slug: "linen-shirt",
      description: "Breathable shirt.",
      basePrice: 249000,
      status: "active",
      averageRating: null,
      reviewCount: 0,
      primaryImage: null,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T11:00:00.000Z",
    });
  });

  test("attaches published review rating summaries to product summaries", async () => {
    const findPublishedRatingSummaries = mock(async (ids: string[]) => {
      expect(ids).toEqual(["product-1"]);
      return {
        "product-1": { averageRating: 4.5, reviewCount: 2 },
      };
    });
    const repository = createRepository({
      findPublicPage: async () => ({
        items: [makeProduct() as ProductWithSummary],
        total: 1,
      }),
      findPublishedRatingSummaries,
    });

    const result = await listPublicProducts(
      { page: 1, limit: 20, sortBy: "createdAt", order: "desc" },
      repository,
    );

    expect(findPublishedRatingSummaries).toHaveBeenCalledTimes(1);
    expect(result.items[0]).toMatchObject({
      averageRating: 4.5,
      reviewCount: 2,
    });
  });

  test("maps the primary summary image with its public storage URL", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SECRET_KEY = "test-secret-key";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";

    const objectKey =
      "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp";
    const repository = createRepository({
      findPublicPage: async () => ({
        items: [
          makeProduct({
            images: [
              {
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
              },
            ],
          }),
        ],
        total: 1,
      }),
    });

    const result = await listPublicProducts(
      { page: 1, limit: 20, sortBy: "createdAt", order: "desc" },
      repository,
    );

    expect(result.items[0]?.primaryImage).toEqual({
      id: "image-1",
      productId: "product-1",
      objectKey,
      publicUrl: `https://example.supabase.co/storage/v1/object/public/product-images/${objectKey}`,
      altText: "Linen shirt front",
      mimeType: "image/webp",
      sizeBytes: 12345,
      sortOrder: 0,
      isPrimary: true,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T11:00:00.000Z",
    });
  });
});

describe("listBestSellingProducts", () => {
  test("forwards pagination, maps products, and attaches rating summaries", async () => {
    const findBestSellingPublicPage = mock(async (params: unknown) => {
      expect(params).toEqual({ skip: 4, take: 4 });
      return {
        items: [makeProduct() as ProductWithSummary],
        total: 9,
      };
    });
    const repository = createRepository({
      findBestSellingPublicPage,
      findPublishedRatingSummaries: async () => ({
        "product-1": { averageRating: 5, reviewCount: 1 },
      }),
    });

    const result = await listBestSellingProducts(
      { page: 2, limit: 4 },
      repository,
    );

    expect(findBestSellingPublicPage).toHaveBeenCalledTimes(1);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 4,
      total: 9,
      totalPages: 3,
    });
    expect(result.items[0]).toMatchObject({
      id: "product-1",
      averageRating: 5,
      reviewCount: 1,
    });
  });

  test("returns an empty page when no paid sales exist", async () => {
    const result = await listBestSellingProducts(
      { page: 1, limit: 4 },
      createRepository(),
    );

    expect(result).toEqual({
      items: [],
      pagination: { page: 1, limit: 4, total: 0, totalPages: 0 },
    });
  });
});

describe("listAdminProducts", () => {
  test("forwards status filter and returns all matching statuses", async () => {
    const repository = createRepository({
      findAdminPage: async (params) => {
        expect(params).toEqual({
          skip: 0,
          take: 20,
          q: "jacket",
          category: "outerwear",
          status: "archived",
          sortBy: "createdAt",
          order: "desc",
        });

        return {
          items: [
            makeProduct({
              id: "product-archived",
              slug: "archived-jacket",
              status: "archived",
            }) as ProductWithSummary,
          ],
          total: 1,
        };
      },
    });

    const result = await listAdminProducts(
      {
        page: 1,
        limit: 20,
        q: "jacket",
        category: "outerwear",
        status: "archived",
        sortBy: "createdAt",
        order: "desc",
      },
      repository,
    );

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.status).toBe("archived");
  });
});

describe("getPublicProduct", () => {
  test("returns active variants with derived final price and empty images", async () => {
    const repository = createRepository({
      findPublicByIdentifier: async () => makeProduct(),
    });

    const product = await getPublicProduct("linen-shirt", repository);

    expect(product.variants).toEqual([
      {
        id: "variant-1",
        productId: "product-1",
        sku: "LINEN-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: "#D8C3A5",
        priceAdjustment: 10000,
        finalPrice: 259000,
        stockQuantity: 12,
        isActive: true,
        createdAt: "2026-12-21T10:00:00.000Z",
        updatedAt: "2026-12-21T11:00:00.000Z",
      },
    ]);
    expect(product.images).toEqual([]);
  });

  test("returns the published review rating summary for product detail", async () => {
    const repository = createRepository({
      findPublicByIdentifier: async () => makeProduct(),
      findPublishedRatingSummaries: async () => ({
        "product-1": { averageRating: 4.25, reviewCount: 4 },
      }),
    });

    const product = await getPublicProduct("linen-shirt", repository);

    expect(product.averageRating).toBe(4.25);
    expect(product.reviewCount).toBe(4);
  });

  test("returns product images with public Supabase Storage URLs", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SECRET_KEY = "test-secret-key";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";

    const objectKey =
      "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp";
    const repository = createRepository({
      findPublicByIdentifier: async () =>
        makeProduct({
          images: [
            {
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
            },
          ],
        }),
    });

    const product = await getPublicProduct("linen-shirt", repository);

    const expectedImage = {
      id: "image-1",
      productId: "product-1",
      objectKey,
      publicUrl: `https://example.supabase.co/storage/v1/object/public/product-images/${objectKey}`,
      altText: "Linen shirt front",
      mimeType: "image/webp",
      sizeBytes: 12345,
      sortOrder: 0,
      isPrimary: true,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T11:00:00.000Z",
    };

    expect(product.images).toEqual([expectedImage]);
    expect(product.primaryImage).toEqual(expectedImage);
  });

  test("returns not found when no active product matches", async () => {
    await expectApiError(getPublicProduct("missing", createRepository()), {
      code: "NOT_FOUND",
      status: 404,
      message: "Product not found.",
    });
  });
});

describe("getAdminProduct", () => {
  test("returns draft products with all variants", async () => {
    const repository = createRepository({
      findById: async () =>
        makeProduct({
          status: "draft",
          variants: [
            {
              id: "variant-1",
              productId: "product-1",
              sku: "LINEN-M-SAND",
              size: "M",
              colorName: "Sand",
              colorCode: "#D8C3A5",
              priceAdjustment: 10000,
              stockQuantity: 12,
              isActive: false,
              createdAt,
              updatedAt,
            },
          ],
        }),
    });

    const product = await getAdminProduct("product-1", repository);

    expect(product.status).toBe("draft");
    expect(product.variants).toHaveLength(1);
    expect(product.variants[0]?.isActive).toBe(false);
  });

  test("returns not found for a missing product", async () => {
    await expectApiError(getAdminProduct("missing", createRepository()), {
      code: "NOT_FOUND",
      status: 404,
      message: "Product not found.",
    });
  });
});

describe("createProduct", () => {
  test("stores null description and returns the created detail", async () => {
    let received: unknown;
    const repository = createRepository({
      create: async (data) => {
        received = data;
        return makeProduct({
          ...data,
          description: null,
          variants: [],
        });
      },
    });

    const product = await createProduct(
      {
        categoryId: "category-1",
        name: "Linen Shirt",
        slug: "linen-shirt",
        basePrice: 249000,
        status: "active",
      },
      repository,
    );

    expect(received).toEqual({
      categoryId: "category-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
      description: null,
      basePrice: 249000,
      status: "active",
    });
    expect(product.status).toBe("active");
    expect(product.variants).toEqual([]);
  });

  test("requires an existing category", async () => {
    await expectApiError(
      createProduct(
        {
          categoryId: "missing",
          name: "Shirt",
          slug: "shirt",
          basePrice: 100000,
          status: "draft",
        },
        createRepository({ categoryExists: async () => false }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Category not found.",
      },
    );
  });

  test("maps duplicate slug errors to a safe conflict response", async () => {
    const repository = createRepository({
      create: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      createProduct(
        {
          categoryId: "category-1",
          name: "Shirt",
          slug: "shirt",
          basePrice: 100000,
          status: "draft",
        },
        repository,
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "A product with this slug already exists.",
      },
    );
  });
});

describe("updateProduct", () => {
  test("updates provided fields after checking existence and category changes", async () => {
    let categoryChecks = 0;
    let receivedData: unknown;
    const repository = createRepository({
      findById: async () => makeProduct(),
      categoryExists: async () => {
        categoryChecks += 1;
        return true;
      },
      update: async (_id, data) => {
        receivedData = data;
        return makeProduct(data);
      },
    });

    const product = await updateProduct(
      "product-1",
      { categoryId: "category-2", basePrice: 300000, description: null },
      repository,
    );

    expect(categoryChecks).toBe(1);
    expect(receivedData).toEqual({
      categoryId: "category-2",
      basePrice: 300000,
      description: null,
    });
    expect(product.basePrice).toBe(300000);
  });

  test("returns not found for a missing product", async () => {
    await expectApiError(
      updateProduct("missing", { name: "New Name" }, createRepository()),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product not found.",
      },
    );
  });

  test("maps duplicate slug errors to a conflict response", async () => {
    const repository = createRepository({
      findById: async () => makeProduct(),
      update: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      updateProduct("product-1", { slug: "taken" }, repository),
      {
        code: "CONFLICT",
        status: 409,
        message: "A product with this slug already exists.",
      },
    );
  });
});

describe("archiveProduct", () => {
  test("sets status to archived", async () => {
    let receivedData: unknown;
    const repository = createRepository({
      findById: async () => makeProduct(),
      update: async (_id, data) => {
        receivedData = data;
        return makeProduct(data);
      },
    });

    await archiveProduct("product-1", repository);

    expect(receivedData).toEqual({ status: "archived" });
  });

  test("returns not found for a missing product", async () => {
    await expectApiError(archiveProduct("missing", createRepository()), {
      code: "NOT_FOUND",
      status: 404,
      message: "Product not found.",
    });
  });
});
