import { describe, expect, mock, test } from "bun:test";
import { Prisma, type Category } from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  CategoryCreateData,
  CategoryRepository,
  CategoryUpdateData,
} from "@/lib/categories/repository";
import {
  archiveCategory,
  createCategory,
  listActiveCategories,
  listAdminCategories,
  updateCategory,
} from "@/lib/categories/service";

const createdAt = new Date("2026-12-21T10:00:00.000Z");
const updatedAt = new Date("2026-12-21T11:00:00.000Z");

function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: "category-1",
    name: "Shirts",
    slug: "shirts",
    description: null,
    isActive: true,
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
  overrides: Partial<CategoryRepository> = {},
): CategoryRepository {
  return {
    findActivePage: async () => ({ items: [], total: 0 }),
    findAdminPage: async () => ({ items: [], total: 0 }),
    findById: async () => null,
    create: async (data) => makeCategory(data),
    update: async (_id, data) => makeCategory(data),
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

describe("listActiveCategories", () => {
  test("converts pagination input and returns DTOs with pagination metadata", async () => {
    const findActivePage = mock(async () => ({
      items: [
        makeCategory(),
        makeCategory({
          id: "category-2",
          name: "Outerwear",
          slug: "outerwear",
          isActive: true,
        }),
      ],
      total: 42,
    }));
    const repository = createRepository({ findActivePage });

    const result = await listActiveCategories(
      { page: 2, limit: 10 },
      repository,
    );

    expect(findActivePage).toHaveBeenCalledWith({ skip: 10, take: 10 });
    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 42,
      totalPages: 5,
    });
    expect(result.items[0]).toEqual({
      id: "category-1",
      name: "Shirts",
      slug: "shirts",
      description: null,
      isActive: true,
      createdAt: "2026-12-21T10:00:00.000Z",
      updatedAt: "2026-12-21T11:00:00.000Z",
    });
  });
});

describe("listAdminCategories", () => {
  test("returns inactive categories with pagination metadata", async () => {
    const findAdminPage = mock(async () => ({
      items: [
        makeCategory(),
        makeCategory({
          id: "category-archived",
          name: "Archived",
          slug: "archived",
          isActive: false,
        }),
      ],
      total: 2,
    }));
    const repository = createRepository({ findAdminPage });

    const result = await listAdminCategories(
      { page: 1, limit: 20 },
      repository,
    );

    expect(findAdminPage).toHaveBeenCalledWith({ skip: 0, take: 20 });
    expect(result.items.map((category) => category.isActive)).toEqual([
      true,
      false,
    ]);
    expect(result.pagination.total).toBe(2);
  });
});

describe("createCategory", () => {
  test("stores a null description when omitted", async () => {
    const create = mock(async (data: CategoryCreateData) =>
      makeCategory({ ...data }),
    );
    const repository = createRepository({ create });

    const category = await createCategory(
      { name: "Outerwear", slug: "outerwear" },
      repository,
    );

    expect(create).toHaveBeenCalledWith({
      name: "Outerwear",
      slug: "outerwear",
      description: null,
    });
    expect(category.name).toBe("Outerwear");
    expect(category.slug).toBe("outerwear");
  });

  test("maps duplicate slug errors to a safe conflict response", async () => {
    const repository = createRepository({
      create: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      createCategory({ name: "Shirts", slug: "shirts" }, repository),
      {
        code: "CONFLICT",
        status: 409,
        message: "A category with this slug already exists.",
      },
    );
  });

  test("rethrows unexpected repository errors", async () => {
    const repository = createRepository({
      create: async () => {
        throw new Error("database unavailable");
      },
    });

    await expect(
      createCategory({ name: "Shirts", slug: "shirts" }, repository),
    ).rejects.toThrow("database unavailable");
  });
});

describe("updateCategory", () => {
  test("returns not found when the category does not exist", async () => {
    const update = mock(async () => makeCategory());
    const repository = createRepository({ update });

    await expectApiError(
      updateCategory("missing-id", { name: "New" }, repository),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Category not found.",
      },
    );
    expect(update).not.toHaveBeenCalled();
  });

  test("updates only provided fields including null description", async () => {
    const update = mock(async (_id: string, data: CategoryUpdateData) =>
      makeCategory(data),
    );
    const repository = createRepository({
      findById: async () => makeCategory(),
      update,
    });

    const category = await updateCategory(
      "category-1",
      { description: null, isActive: false },
      repository,
    );

    expect(update).toHaveBeenCalledWith("category-1", {
      description: null,
      isActive: false,
    });
    expect(category.description).toBeNull();
    expect(category.isActive).toBe(false);
  });

  test("maps duplicate slug errors on update", async () => {
    const repository = createRepository({
      findById: async () => makeCategory(),
      update: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      updateCategory("category-1", { slug: "outerwear" }, repository),
      {
        code: "CONFLICT",
        status: 409,
        message: "A category with this slug already exists.",
      },
    );
  });

  test("maps concurrent record removal to not found", async () => {
    const repository = createRepository({
      findById: async () => makeCategory(),
      update: async () => {
        throw prismaError("P2025");
      },
    });

    await expectApiError(
      updateCategory("category-1", { name: "Updated" }, repository),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Category not found.",
      },
    );
  });
});

describe("archiveCategory", () => {
  test("returns not found when the category does not exist", async () => {
    const update = mock(async () => makeCategory());
    const repository = createRepository({ update });

    await expectApiError(archiveCategory("missing-id", repository), {
      code: "NOT_FOUND",
      status: 404,
      message: "Category not found.",
    });
    expect(update).not.toHaveBeenCalled();
  });

  test("deactivates an existing category without deleting it", async () => {
    const update = mock(async (_id: string, data: CategoryUpdateData) =>
      makeCategory(data),
    );
    const repository = createRepository({
      findById: async () => makeCategory(),
      update,
    });

    await archiveCategory("category-1", repository);

    expect(update).toHaveBeenCalledWith("category-1", { isActive: false });
  });
});
