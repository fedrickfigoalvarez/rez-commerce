import { beforeEach, describe, expect, mock, test } from "bun:test";
import type {
  CreateReviewRecordResult,
  ReviewWithDetails,
} from "@/lib/reviews/repository";

type GuardMode = "customer" | "admin" | "unauthenticated";

let guardMode: GuardMode = "customer";
let productExists = true;
let eligible = true;
let createResult: CreateReviewRecordResult;
let publicItems: ReviewWithDetails[] = [];
let publicTotal = 0;
let adminItems: ReviewWithDetails[] = [];
let adminTotal = 0;
let updateResult: ReviewWithDetails | null = null;

const calls: Array<{ name: string; args: unknown }> = [];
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

mock.module("server-only", () => ({}));

mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async () => {
        if (guardMode === "unauthenticated") {
          return null;
        }

        return {
          user: {
            id: guardMode === "admin" ? "admin-1" : "user-1",
            name: guardMode === "admin" ? "Admin" : "Customer",
            email:
              guardMode === "admin"
                ? "admin@example.com"
                : "customer@example.com",
            role: guardMode === "admin" ? "admin" : "customer",
          },
        };
      },
    },
  },
}));

mock.module("@/lib/auth/guards", () => {
  class AuthGuardError extends Error {
    readonly code: "UNAUTHENTICATED" | "FORBIDDEN";

    constructor(code: "UNAUTHENTICATED" | "FORBIDDEN", message: string) {
      super(message);
      this.name = "AuthGuardError";
      this.code = code;
    }
  }

  async function requireRequestUser(request: Request) {
    const { auth } = await import("@/lib/auth/auth");
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session) {
      throw new AuthGuardError(
        "UNAUTHENTICATED",
        "Authentication is required.",
      );
    }

    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role === "admin" ? "admin" : "customer",
    };
  }

  async function requireRequestAdmin(request: Request) {
    const user = await requireRequestUser(request);

    if (user.role !== "admin") {
      throw new AuthGuardError("FORBIDDEN", "Admin access is required.");
    }

    return user;
  }

  return {
    AuthGuardError,
    requireRequestUser,
    requireRequestAdmin,
  };
});

mock.module("@/lib/reviews/repository", () => ({
  reviewRepository: {
    findActiveProductByIdentifier: async (identifier: string) => {
      calls.push({ name: "findActiveProductByIdentifier", args: identifier });
      return productExists
        ? { id: "product-1", name: "Linen Shirt", slug: "linen-shirt" }
        : null;
    },
    hasDeliveredPurchase: async (params: unknown) => {
      calls.push({ name: "hasDeliveredPurchase", args: params });
      return eligible;
    },
    create: async (data: unknown) => {
      calls.push({ name: "create", args: data });
      return createResult;
    },
    findPublicPageByProduct: async (params: unknown) => {
      calls.push({ name: "findPublicPageByProduct", args: params });
      return { items: publicItems, total: publicTotal };
    },
    findAdminPage: async (params: unknown) => {
      calls.push({ name: "findAdminPage", args: params });
      return { items: adminItems, total: adminTotal };
    },
    updateStatus: async (params: unknown) => {
      calls.push({ name: "updateStatus", args: params });
      return updateResult;
    },
  },
}));

const productReviewsRoute = await import(
  "@/app/api/v1/products/[id]/reviews/route"
);
const adminReviewsRoute = await import("@/app/api/v1/admin/reviews/route");
const adminReviewRoute = await import(
  "@/app/api/v1/admin/reviews/[id]/route"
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
  guardMode = "customer";
  productExists = true;
  eligible = true;
  createResult = { status: "created", review: makeReview() };
  publicItems = [makeReview()];
  publicTotal = 1;
  adminItems = [makeReview()];
  adminTotal = 1;
  updateResult = makeReview({ status: "hidden" });
  calls.length = 0;
});

describe("GET /api/v1/products/:id/reviews", () => {
  test("returns published reviews with pagination for an active product", async () => {
    const response = await productReviewsRoute.GET(
      new Request(
        "http://localhost/api/v1/products/linen-shirt/reviews?page=2&limit=10",
      ),
      { params: Promise.resolve({ id: "linen-shirt" }) },
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      success: true,
      data: [
        {
          id: "review-1",
          productId: "product-1",
          rating: 5,
          content: "Great fabric and fit",
          author: { id: "user-1", name: "Ayu Lestari" },
        },
      ],
      meta: {
        pagination: { page: 2, limit: 10, total: 1, totalPages: 1 },
      },
    });
    expect(JSON.stringify(body)).not.toContain("ayu@example.com");
    expect(calls).toEqual([
      { name: "findActiveProductByIdentifier", args: "linen-shirt" },
      {
        name: "findPublicPageByProduct",
        args: { productId: "product-1", skip: 10, take: 10 },
      },
    ]);
  });

  test("returns not found for a missing or inactive product", async () => {
    productExists = false;

    const response = await productReviewsRoute.GET(
      new Request("http://localhost/api/v1/products/missing/reviews"),
      { params: Promise.resolve({ id: "missing" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });

  test("validates pagination and product identifier", async () => {
    const invalidLimit = await productReviewsRoute.GET(
      new Request("http://localhost/api/v1/products/product-1/reviews?limit=101"),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(invalidLimit.status).toBe(400);
    expect((await readError(invalidLimit)).error.code).toBe("VALIDATION_ERROR");

    const invalidIdentifier = await productReviewsRoute.GET(
      new Request("http://localhost/api/v1/products/reviews"),
      { params: Promise.resolve({ id: "   " }) },
    );

    expect(invalidIdentifier.status).toBe(400);
    expect((await readError(invalidIdentifier)).error.code).toBe(
      "VALIDATION_ERROR",
    );
    expect(calls).toHaveLength(0);
  });
});

describe("POST /api/v1/products/:id/reviews", () => {
  test("requires authentication before validating input", async () => {
    guardMode = "unauthenticated";

    const response = await productReviewsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/reviews",
        "POST",
        {},
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
    expect(calls).toHaveLength(0);
  });

  test("rejects invalid rating and content", async () => {
    const response = await productReviewsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/reviews",
        "POST",
        { rating: 6, content: "short" },
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.some((detail) => detail.field === "body.rating")).toBe(
      true,
    );
    expect(
      body.error.details?.some((detail) => detail.field === "body.content"),
    ).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("creates a review for an eligible customer and strips unknown fields", async () => {
    const response = await productReviewsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/reviews",
        "POST",
        {
          rating: 5,
          content: "  Great fabric and fit  ",
          userId: "attacker-user",
          productId: "attacker-product",
          status: "hidden",
        },
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: {
        id: "review-1",
        rating: 5,
        content: "Great fabric and fit",
        author: { id: "user-1", name: "Ayu Lestari" },
      },
    });
    expect(calls).toEqual([
      { name: "findActiveProductByIdentifier", args: "product-1" },
      {
        name: "hasDeliveredPurchase",
        args: { userId: "user-1", productId: "product-1" },
      },
      {
        name: "create",
        args: {
          userId: "user-1",
          productId: "product-1",
          rating: 5,
          content: "Great fabric and fit",
        },
      },
    ]);
  });

  test("rejects an ineligible customer with forbidden", async () => {
    eligible = false;

    const response = await productReviewsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/reviews",
        "POST",
        { rating: 5, content: "Great fabric and fit" },
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await readError(response)).error).toMatchObject({
      code: "FORBIDDEN",
      message:
        "Only customers with a delivered order for this product can submit a review.",
    });
  });

  test("rejects duplicate reviews with conflict", async () => {
    createResult = { status: "duplicate" };

    const response = await productReviewsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/product-1/reviews",
        "POST",
        { rating: 5, content: "Great fabric and fit" },
      ),
      { params: Promise.resolve({ id: "product-1" }) },
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error).toMatchObject({
      code: "CONFLICT",
      message: "You have already reviewed this product.",
    });
  });

  test("returns not found when the product is unavailable", async () => {
    productExists = false;

    const response = await productReviewsRoute.POST(
      jsonRequest(
        "http://localhost/api/v1/products/missing/reviews",
        "POST",
        { rating: 5, content: "Great fabric and fit" },
      ),
      { params: Promise.resolve({ id: "missing" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/v1/admin/reviews", () => {
  test("requires an admin session", async () => {
    guardMode = "customer";

    const response = await adminReviewsRoute.GET(
      new Request("http://localhost/api/v1/admin/reviews"),
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
    expect(calls).toHaveLength(0);
  });

  test("lists reviews for admins with filters and pagination", async () => {
    guardMode = "admin";

    const response = await adminReviewsRoute.GET(
      new Request(
        "http://localhost/api/v1/admin/reviews?status=hidden&q=linen&page=2&limit=10",
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: [
        {
          id: "review-1",
          status: "published",
          customer: { id: "user-1", email: "ayu@example.com" },
          product: { id: "product-1", slug: "linen-shirt" },
        },
      ],
      meta: { pagination: { page: 2, limit: 10, total: 1, totalPages: 1 } },
    });
    expect(calls).toEqual([
      {
        name: "findAdminPage",
        args: {
          skip: 10,
          take: 10,
          status: "hidden",
          q: "linen",
        },
      },
    ]);
  });

  test("validates admin review filters", async () => {
    guardMode = "admin";

    const response = await adminReviewsRoute.GET(
      new Request("http://localhost/api/v1/admin/reviews?status=deleted"),
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(calls).toHaveLength(0);
  });
});

describe("PATCH /api/v1/admin/reviews/:id", () => {
  test("forbids non-admin users before validation", async () => {
    guardMode = "customer";

    const response = await adminReviewRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/reviews/review-1",
        "PATCH",
        {},
      ),
      { params: Promise.resolve({ id: "review-1" }) },
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
    expect(calls).toHaveLength(0);
  });

  test("validates moderation status", async () => {
    guardMode = "admin";

    const response = await adminReviewRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/reviews/review-1",
        "PATCH",
        { status: "deleted" },
      ),
      { params: Promise.resolve({ id: "review-1" }) },
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(calls).toHaveLength(0);
  });

  test("updates moderation status and returns the review", async () => {
    guardMode = "admin";

    const response = await adminReviewRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/reviews/review-1",
        "PATCH",
        { status: "hidden", userId: "attacker-user" },
      ),
      { params: Promise.resolve({ id: "review-1" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: { id: "review-1", status: "hidden" },
    });
    expect(calls).toEqual([
      {
        name: "updateStatus",
        args: { reviewId: "review-1", status: "hidden" },
      },
    ]);
  });

  test("returns not found for a missing review", async () => {
    guardMode = "admin";
    updateResult = null;

    const response = await adminReviewRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/admin/reviews/missing",
        "PATCH",
        { status: "published" },
      ),
      { params: Promise.resolve({ id: "missing" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
  });
});
