import { describe, expect, spyOn, test } from "bun:test";
import { z } from "zod";
import { ApiError, toApiError } from "@/lib/api/errors";
import {
  apiCollection,
  apiErrorResponse,
  apiNoContent,
  apiSuccess,
} from "@/lib/api/responses";
import {
  createPaginationMeta,
  idParamSchema,
  paginationQuerySchema,
} from "@/lib/api/schemas";
import { formatFieldPath, parseInput } from "@/lib/api/validation";

describe("pagination schemas", () => {
  test("applies default page and limit", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  test("coerces valid query strings into numbers", () => {
    expect(
      paginationQuerySchema.parse({ page: "2", limit: "50" }),
    ).toEqual({ page: 2, limit: 50 });
  });

  test.each([
    { page: "0" },
    { page: "-1" },
    { page: "abc" },
    { page: "1.5" },
    { page: "" },
    { limit: "0" },
    { limit: "101" },
    { limit: "abc" },
  ])("rejects invalid pagination input %j", (input) => {
    expect(paginationQuerySchema.safeParse(input).success).toBe(false);
  });

  test("accepts boundary values", () => {
    expect(paginationQuerySchema.parse({ page: "1", limit: "1" })).toEqual({
      page: 1,
      limit: 1,
    });
    expect(paginationQuerySchema.parse({ page: "3", limit: "100" })).toEqual({
      page: 3,
      limit: 100,
    });
  });

  test("builds pagination metadata", () => {
    expect(createPaginationMeta({ page: 1, limit: 20, total: 42 })).toEqual({
      page: 1,
      limit: 20,
      total: 42,
      totalPages: 3,
    });
    expect(createPaginationMeta({ page: 1, limit: 20, total: 0 })).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });
});

describe("id parameter schema", () => {
  test("trims and accepts a non-empty id", () => {
    expect(idParamSchema.parse({ id: "  product-123  " })).toEqual({
      id: "product-123",
    });
  });

  test.each(["", "   "])("rejects empty id %j", (id) => {
    expect(idParamSchema.safeParse({ id }).success).toBe(false);
  });

  test("rejects ids longer than 100 characters", () => {
    expect(idParamSchema.safeParse({ id: "a".repeat(101) }).success).toBe(
      false,
    );
  });
});

describe("parseInput", () => {
  test("returns validated data", () => {
    expect(parseInput(paginationQuerySchema, { page: "3" }, "query")).toEqual({
      page: 3,
      limit: 20,
    });
  });

  test("throws an ApiError with field details for invalid query input", () => {
    let caught: unknown;

    try {
      parseInput(paginationQuerySchema, { page: "0", limit: "500" }, "query");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.code).toBe("VALIDATION_ERROR");
    expect(apiError.status).toBe(400);
    expect(apiError.details?.map((detail) => detail.field)).toEqual([
      "query.page",
      "query.limit",
    ]);
    expect(apiError.details?.every((detail) => detail.message.length > 0)).toBe(
      true,
    );
  });

  test("formats nested body issue paths", () => {
    const schema = z.object({
      items: z.array(
        z.object({
          quantity: z.number().int().min(1),
        }),
      ),
    });

    let caught: unknown;

    try {
      parseInput(
        schema,
        { items: [{ quantity: 0 }, { quantity: 1 }, { quantity: 0 }] },
        "body",
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).details?.map((detail) => detail.field)).toEqual(
      ["body.items[0].quantity", "body.items[2].quantity"],
    );
  });
});

describe("field path formatting", () => {
  test("handles nested properties and array indexes", () => {
    expect(formatFieldPath("body", ["items", 0, "price"])).toBe(
      "body.items[0].price",
    );
    expect(formatFieldPath("query", [])).toBe("query");
  });
});

describe("ApiError mapping", () => {
  test("maps every baseline error code to its HTTP status", () => {
    expect(ApiError.validation([]).status).toBe(400);
    expect(ApiError.unauthenticated().status).toBe(401);
    expect(ApiError.forbidden().status).toBe(403);
    expect(ApiError.notFound().status).toBe(404);
    expect(ApiError.conflict("Already exists.").status).toBe(409);
    expect(new ApiError("INTERNAL_ERROR", "Failed.").status).toBe(500);
  });

  test("returns existing ApiError instances unchanged", () => {
    const error = ApiError.notFound();

    expect(toApiError(error)).toBe(error);
  });

  test("maps AuthGuardError to safe authentication errors", () => {
    const unauthenticated = Object.assign(new Error("Authentication is required."), {
      name: "AuthGuardError",
      code: "UNAUTHENTICATED",
    });
    const forbidden = Object.assign(new Error("Admin access is required."), {
      name: "AuthGuardError",
      code: "FORBIDDEN",
    });

    expect(toApiError(unauthenticated)).toMatchObject({
      code: "UNAUTHENTICATED",
      status: 401,
      message: "Authentication is required.",
    });
    expect(toApiError(forbidden)).toMatchObject({
      code: "FORBIDDEN",
      status: 403,
      message: "Admin access is required.",
    });
  });

  test("maps unknown errors to a safe internal error", () => {
    const mapped = toApiError(
      new Error('relation "products" does not exist: secret SQL'),
    );

    expect(mapped.code).toBe("INTERNAL_ERROR");
    expect(mapped.status).toBe(500);
    expect(mapped.message).toBe("Something went wrong. Please try again.");
    expect(mapped.message).not.toContain("products");
  });
});

describe("response helpers", () => {
  test("builds a success envelope with status and JSON content type", async () => {
    const response = apiSuccess({ id: "abc" });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(await response.json()).toEqual({
      success: true,
      data: { id: "abc" },
    });
  });

  test("supports a 201 created status", async () => {
    const response = apiSuccess({ id: "abc" }, 201);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      data: { id: "abc" },
    });
  });

  test("builds a collection envelope with pagination metadata", async () => {
    const pagination = createPaginationMeta({
      page: 2,
      limit: 10,
      total: 25,
    });
    const response = apiCollection([{ id: "abc" }], pagination);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: [{ id: "abc" }],
      meta: {
        pagination: { page: 2, limit: 10, total: 25, totalPages: 3 },
      },
    });
  });

  test("sends no body for 204 responses", async () => {
    const response = apiNoContent();

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  test("serializes ApiError as a safe error envelope", async () => {
    const response = apiErrorResponse(
      ApiError.validation([{ field: "body.email", message: "Invalid email." }]),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "The request is invalid.",
        details: [{ field: "body.email", message: "Invalid email." }],
      },
    });
  });

  test("logs unexpected errors and hides their details from the response", async () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    const originalError = new Error(
      "PrismaClientKnownRequestError: relation \"orders\" missing",
    );
    const response = apiErrorResponse(originalError);

    try {
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body).toEqual({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Something went wrong. Please try again.",
        },
      });
      expect(JSON.stringify(body)).not.toContain("Prisma");
      expect(errorSpy).toHaveBeenCalledTimes(1);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
