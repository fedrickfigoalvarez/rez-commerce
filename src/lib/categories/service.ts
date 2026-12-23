import { Prisma, type Category } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
  type PaginationQuery,
} from "@/lib/api/schemas";
import {
  categoryRepository,
  type CategoryRepository,
  type CategoryUpdateData,
} from "@/lib/categories/repository";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/lib/categories/schemas";

export type CategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ActiveCategoryList = {
  items: CategoryDto[];
  pagination: PaginationMeta;
};

function toCategoryDto(category: Category): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    isActive: category.isActive,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function mapCategoryWriteError(error: unknown): ApiError {
  if (isPrismaErrorCode(error, "P2002")) {
    return ApiError.conflict("A category with this slug already exists.");
  }

  if (isPrismaErrorCode(error, "P2025")) {
    return ApiError.notFound("Category not found.");
  }

  throw error;
}

export async function listActiveCategories(
  query: PaginationQuery,
  repository: CategoryRepository = categoryRepository,
): Promise<ActiveCategoryList> {
  const { items, total } = await repository.findActivePage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: items.map(toCategoryDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function listAdminCategories(
  query: PaginationQuery,
  repository: CategoryRepository = categoryRepository,
): Promise<ActiveCategoryList> {
  const { items, total } = await repository.findAdminPage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: items.map(toCategoryDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function createCategory(
  input: CreateCategoryInput,
  repository: CategoryRepository = categoryRepository,
): Promise<CategoryDto> {
  try {
    const category = await repository.create({
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
    });

    return toCategoryDto(category);
  } catch (error) {
    throw mapCategoryWriteError(error);
  }
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  repository: CategoryRepository = categoryRepository,
): Promise<CategoryDto> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Category not found.");
  }

  const data: CategoryUpdateData = {};

  if (input.name !== undefined) {
    data.name = input.name;
  }

  if (input.slug !== undefined) {
    data.slug = input.slug;
  }

  if (input.description !== undefined) {
    data.description = input.description;
  }

  if (input.isActive !== undefined) {
    data.isActive = input.isActive;
  }

  try {
    const category = await repository.update(id, data);

    return toCategoryDto(category);
  } catch (error) {
    throw mapCategoryWriteError(error);
  }
}

export async function archiveCategory(
  id: string,
  repository: CategoryRepository = categoryRepository,
): Promise<void> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Category not found.");
  }

  try {
    await repository.update(id, { isActive: false });
  } catch (error) {
    throw mapCategoryWriteError(error);
  }
}
