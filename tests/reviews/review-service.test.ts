import { describe, expect, mock, test } from "bun:test";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  CreateReviewRecordResult,
  ReviewRepository,
  ReviewWithDetails,
} from "@/lib/reviews/repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const {
  listAdminReviews,
  listProductReviews,
  submitProductReview,
  updateAdminReviewStatus,
} = await import("@/lib/reviews/service");

const createdAt = new Date("2026-12-31T10:00:00.000Z");
const updatedAt = new Date("2026-12-31T10:05:00.000Z");

function makeReview(
  overrides: Partial<ReviewWithDetails> = {},
): ReviewWithDetails {
  return {
    id: "review-1",
    userId: "user-1",
    productId: "product-1",
    rating: 5,
    content: "Great fabric and fit",
    status: "published",
    createdAt,
    updatedAt,
    user: {
      id: "user-1",
      name: "Ayu Lestari",
      email: "ayu@example.com",
    },
    product: {
      id: "product-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
    },
    ...overrides,
  };
}

function createRepository(
  overrides: Partial<ReviewRepository> = {},
): ReviewRepository {
  return {
    findActiveProductByIdentifier: async () => ({
      id: "product-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
    }),
    hasDeliveredPurchase: async () => true,
    create: async () => ({ status: "created", review: makeReview() }),
    findPublicPageByProduct: async () => ({ items: [], total: 0 }),
    findAdminPage: async () => ({ items: [], total: 0 }),
    updateStatus: async () => null,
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

describe("listProductReviews", () => {
  test("resolves the active product and returns published review pagination", async () => {
    const findActiveProductByIdentifier = mock(async () => ({
      id: "product-1",
      name: "Linen Shirt",
      slug: "linen-shirt",
    }));
    const findPublicPageByProduct = mock(async () => ({
      items: [makeReview()],
      total: 21,
    }));
    const repository = createRepository({
      findActiveProductByIdentifier,
      findPublicPageByProduct,
    });

    const result = await listProductReviews(
      "linen-shirt",
      { page: 2, limit: 20 },
      repository,
    );

    expect(findActiveProductByIdentifier).toHaveBeenCalledWith("linen-shirt");
    expect(findPublicPageByProduct).toHaveBeenCalledWith({
      productId: "product-1",
      skip: 20,
      take: 20,
    });
    expect(result.pagination).toEqual({
      page: 2,
      limit: 20,
      total: 21,
      totalPages: 2,
    });
    expect(result.items).toEqual([
      {
        id: "review-1",
        productId: "product-1",
        rating: 5,
        content: "Great fabric and fit",
        author: { id: "user-1", name: "Ayu Lestari" },
        createdAt: "2026-12-31T10:00:00.000Z",
        updatedAt: "2026-12-31T10:05:00.000Z",
      },
    ]);
  });

  test("returns not found when the product is missing or inactive", async () => {
    await expectApiError(
      listProductReviews(
        "missing-product",
        { page: 1, limit: 20 },
        createRepository({
          findActiveProductByIdentifier: async () => null,
        }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product not found.",
      },
    );
  });
});

describe("submitProductReview", () => {
  test("allows an eligible customer and persists the authenticated owner", async () => {
    const hasDeliveredPurchase = mock(async () => true);
    const create = mock(async () => ({
      status: "created",
      review: makeReview(),
    }) satisfies CreateReviewRecordResult);
    const repository = createRepository({ hasDeliveredPurchase, create });

    const result = await submitProductReview(
      "user-1",
      "product-1",
      { rating: 5, content: "Great fabric and fit" },
      repository,
    );

    expect(hasDeliveredPurchase).toHaveBeenCalledWith({
      userId: "user-1",
      productId: "product-1",
    });
    expect(create).toHaveBeenCalledWith({
      userId: "user-1",
      productId: "product-1",
      rating: 5,
      content: "Great fabric and fit",
    });
    expect(result.id).toBe("review-1");
  });

  test("rejects a customer without a delivered purchase", async () => {
    const create = mock(async () => ({
      status: "created",
      review: makeReview(),
    }) satisfies CreateReviewRecordResult);
    const repository = createRepository({
      hasDeliveredPurchase: async () => false,
      create,
    });

    await expectApiError(
      submitProductReview(
        "user-1",
        "product-1",
        { rating: 5, content: "Great fabric and fit" },
        repository,
      ),
      {
        code: "FORBIDDEN",
        status: 403,
        message:
          "Only customers with a delivered order for this product can submit a review.",
      },
    );
    expect(create).not.toHaveBeenCalled();
  });

  test("rejects duplicate reviews for the same product", async () => {
    await expectApiError(
      submitProductReview(
        "user-1",
        "product-1",
        { rating: 5, content: "Great fabric and fit" },
        createRepository({
          create: async () => ({ status: "duplicate" }),
        }),
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "You have already reviewed this product.",
      },
    );
  });

  test("returns not found before checking eligibility when product is unavailable", async () => {
    const hasDeliveredPurchase = mock(async () => true);

    await expectApiError(
      submitProductReview(
        "user-1",
        "missing-product",
        { rating: 5, content: "Great fabric and fit" },
        createRepository({
          findActiveProductByIdentifier: async () => null,
          hasDeliveredPurchase,
        }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product not found.",
      },
    );
    expect(hasDeliveredPurchase).not.toHaveBeenCalled();
  });
});

describe("listAdminReviews", () => {
  test("forwards filters and returns admin review details", async () => {
    const findAdminPage = mock(async () => ({
      items: [makeReview({ status: "hidden" })],
      total: 1,
    }));
    const repository = createRepository({ findAdminPage });

    const result = await listAdminReviews(
      { page: 1, limit: 20, status: "hidden", q: "linen" },
      repository,
    );

    expect(findAdminPage).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      status: "hidden",
      q: "linen",
    });
    expect(result.items[0]).toEqual({
      id: "review-1",
      productId: "product-1",
      rating: 5,
      content: "Great fabric and fit",
      status: "hidden",
      customer: {
        id: "user-1",
        name: "Ayu Lestari",
        email: "ayu@example.com",
      },
      product: {
        id: "product-1",
        name: "Linen Shirt",
        slug: "linen-shirt",
      },
      createdAt: "2026-12-31T10:00:00.000Z",
      updatedAt: "2026-12-31T10:05:00.000Z",
    });
  });
});

describe("updateAdminReviewStatus", () => {
  test("updates moderation status through the repository", async () => {
    const updateStatus = mock(async () => makeReview({ status: "hidden" }));

    const result = await updateAdminReviewStatus(
      "review-1",
      { status: "hidden" },
      createRepository({ updateStatus }),
    );

    expect(updateStatus).toHaveBeenCalledWith({
      reviewId: "review-1",
      status: "hidden",
    });
    expect(result.status).toBe("hidden");
  });

  test("returns not found when the review does not exist", async () => {
    await expectApiError(
      updateAdminReviewStatus(
        "missing-review",
        { status: "published" },
        createRepository({ updateStatus: async () => null }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Review not found.",
      },
    );
  });
});
