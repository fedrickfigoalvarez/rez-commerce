import { Prisma, type ProductStatus, type ProductVariant } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
} from "@/lib/api/schemas";
import {
  toProductImageDto,
  type ProductImageDto,
} from "@/lib/product-images/dto";
import {
  productRepository,
  type ProductCreateData,
  type ProductRatingSummary,
  type ProductRepository,
  type ProductUpdateData,
  type ProductWithDetails,
  type ProductWithSummary,
} from "@/lib/products/repository";
import type {
  AdminProductListQuery,
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from "@/lib/products/schemas";

export type ProductCategorySummaryDto = {
  id: string;
  name: string;
  slug: string;
};

export type ProductSummaryDto = {
  id: string;
  categoryId: string;
  category: ProductCategorySummaryDto;
  name: string;
  slug: string;
  description: string | null;
  basePrice: number;
  status: ProductStatus;
  averageRating: number | null;
  reviewCount: number;
  primaryImage: ProductImageDto | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductVariantDto = {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  colorCode: string | null;
  priceAdjustment: number;
  finalPrice: number;
  stockQuantity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductDetailDto = ProductSummaryDto & {
  variants: ProductVariantDto[];
  images: ProductImageDto[];
};

export type PublicProductList = {
  items: ProductSummaryDto[];
  pagination: PaginationMeta;
};

const EMPTY_RATING_SUMMARY: ProductRatingSummary = {
  averageRating: null,
  reviewCount: 0,
};

function toSummaryDto(
  product: ProductWithSummary,
  rating: ProductRatingSummary = EMPTY_RATING_SUMMARY,
): ProductSummaryDto {
  const primaryImage =
    product.images.find((image) => image.isPrimary) ??
    product.images[0] ??
    null;

  return {
    id: product.id,
    categoryId: product.categoryId,
    category: {
      id: product.category.id,
      name: product.category.name,
      slug: product.category.slug,
    },
    name: product.name,
    slug: product.slug,
    description: product.description,
    basePrice: product.basePrice,
    status: product.status,
    averageRating: rating.averageRating,
    reviewCount: rating.reviewCount,
    primaryImage: primaryImage ? toProductImageDto(primaryImage) : null,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

function toVariantDto(
  variant: ProductVariant,
  basePrice: number,
): ProductVariantDto {
  return {
    id: variant.id,
    productId: variant.productId,
    sku: variant.sku,
    size: variant.size,
    colorName: variant.colorName,
    colorCode: variant.colorCode,
    priceAdjustment: variant.priceAdjustment,
    finalPrice: basePrice + variant.priceAdjustment,
    stockQuantity: variant.stockQuantity,
    isActive: variant.isActive,
    createdAt: variant.createdAt.toISOString(),
    updatedAt: variant.updatedAt.toISOString(),
  };
}

function toDetailDto(
  product: ProductWithDetails,
  rating: ProductRatingSummary = EMPTY_RATING_SUMMARY,
): ProductDetailDto {
  return {
    ...toSummaryDto(product, rating),
    variants: product.variants.map((variant) =>
      toVariantDto(variant, product.basePrice),
    ),
    images: product.images.map(toProductImageDto),
  };
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function mapProductWriteError(error: unknown): ApiError {
  if (isPrismaErrorCode(error, "P2002")) {
    return ApiError.conflict("A product with this slug already exists.");
  }

  if (isPrismaErrorCode(error, "P2003")) {
    return ApiError.notFound("Category not found.");
  }

  if (isPrismaErrorCode(error, "P2025")) {
    return ApiError.notFound("Product not found.");
  }

  throw error;
}

async function ensureCategoryExists(
  categoryId: string,
  repository: ProductRepository,
): Promise<void> {
  const exists = await repository.categoryExists(categoryId);

  if (!exists) {
    throw ApiError.notFound("Category not found.");
  }
}

async function getProductRatingSummary(
  productId: string,
  repository: ProductRepository,
): Promise<ProductRatingSummary> {
  const ratings = await repository.findPublishedRatingSummaries([productId]);

  return ratings[productId] ?? EMPTY_RATING_SUMMARY;
}

async function toSummaryDtos(
  products: ProductWithSummary[],
  repository: ProductRepository,
): Promise<ProductSummaryDto[]> {
  const ratings = await repository.findPublishedRatingSummaries(
    products.map((product) => product.id),
  );

  return products.map((product) =>
    toSummaryDto(product, ratings[product.id] ?? EMPTY_RATING_SUMMARY),
  );
}

export async function listPublicProducts(
  query: ProductListQuery,
  repository: ProductRepository = productRepository,
): Promise<PublicProductList> {
  const { items, total } = await repository.findPublicPage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    q: query.q,
    category: query.category,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    size: query.size,
    color: query.color,
    sortBy: query.sortBy,
    order: query.order,
  });

  return {
    items: await toSummaryDtos(items, repository),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function listBestSellingProducts(
  query: { page: number; limit: number },
  repository: ProductRepository = productRepository,
): Promise<PublicProductList> {
  const { items, total } = await repository.findBestSellingPublicPage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: await toSummaryDtos(items, repository),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function listAdminProducts(
  query: AdminProductListQuery,
  repository: ProductRepository = productRepository,
): Promise<PublicProductList> {
  const { items, total } = await repository.findAdminPage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    q: query.q,
    category: query.category,
    status: query.status,
    sortBy: query.sortBy,
    order: query.order,
  });

  return {
    items: await toSummaryDtos(items, repository),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function getPublicProduct(
  identifier: string,
  repository: ProductRepository = productRepository,
): Promise<ProductDetailDto> {
  const product = await repository.findPublicByIdentifier(identifier);

  if (!product) {
    throw ApiError.notFound("Product not found.");
  }

  return toDetailDto(
    product,
    await getProductRatingSummary(product.id, repository),
  );
}

export async function getAdminProduct(
  id: string,
  repository: ProductRepository = productRepository,
): Promise<ProductDetailDto> {
  const product = await repository.findById(id);

  if (!product) {
    throw ApiError.notFound("Product not found.");
  }

  return toDetailDto(
    product,
    await getProductRatingSummary(product.id, repository),
  );
}

export async function createProduct(
  input: CreateProductInput,
  repository: ProductRepository = productRepository,
): Promise<ProductDetailDto> {
  await ensureCategoryExists(input.categoryId, repository);

  const data: ProductCreateData = {
    categoryId: input.categoryId,
    name: input.name,
    slug: input.slug,
    description: input.description ?? null,
    basePrice: input.basePrice,
    status: input.status,
  };

  try {
    const product = await repository.create(data);

    return toDetailDto(product);
  } catch (error) {
    throw mapProductWriteError(error);
  }
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
  repository: ProductRepository = productRepository,
): Promise<ProductDetailDto> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Product not found.");
  }

  if (
    input.categoryId !== undefined &&
    input.categoryId !== existing.categoryId
  ) {
    await ensureCategoryExists(input.categoryId, repository);
  }

  const data: ProductUpdateData = {};

  if (input.categoryId !== undefined) {
    data.categoryId = input.categoryId;
  }

  if (input.name !== undefined) {
    data.name = input.name;
  }

  if (input.slug !== undefined) {
    data.slug = input.slug;
  }

  if (input.description !== undefined) {
    data.description = input.description;
  }

  if (input.basePrice !== undefined) {
    data.basePrice = input.basePrice;
  }

  if (input.status !== undefined) {
    data.status = input.status;
  }

  try {
    const product = await repository.update(id, data);

    return toDetailDto(
      product,
      await getProductRatingSummary(product.id, repository),
    );
  } catch (error) {
    throw mapProductWriteError(error);
  }
}

export async function archiveProduct(
  id: string,
  repository: ProductRepository = productRepository,
): Promise<void> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Product not found.");
  }

  try {
    await repository.update(id, { status: "archived" });
  } catch (error) {
    throw mapProductWriteError(error);
  }
}
