import { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import type { ProductVariantDto } from "@/lib/products/service";
import {
  variantRepository,
  type VariantCreateData,
  type VariantRepository,
  type VariantUpdateData,
  type VariantWithBasePrice,
} from "@/lib/variants/repository";
import type {
  CreateVariantInput,
  UpdateVariantInput,
} from "@/lib/variants/schemas";

function toVariantDto(variant: VariantWithBasePrice): ProductVariantDto {
  return {
    id: variant.id,
    productId: variant.productId,
    sku: variant.sku,
    size: variant.size,
    colorName: variant.colorName,
    colorCode: variant.colorCode,
    priceAdjustment: variant.priceAdjustment,
    finalPrice: variant.product.basePrice + variant.priceAdjustment,
    stockQuantity: variant.stockQuantity,
    isActive: variant.isActive,
    createdAt: variant.createdAt.toISOString(),
    updatedAt: variant.updatedAt.toISOString(),
  };
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function mapVariantWriteError(error: unknown): ApiError {
  if (isPrismaErrorCode(error, "P2002")) {
    return ApiError.conflict("A variant with this SKU already exists.");
  }

  if (isPrismaErrorCode(error, "P2003")) {
    return ApiError.notFound("Product not found.");
  }

  if (isPrismaErrorCode(error, "P2025")) {
    return ApiError.notFound("Variant not found.");
  }

  throw error;
}

export async function createVariant(
  productId: string,
  input: CreateVariantInput,
  repository: VariantRepository = variantRepository,
): Promise<ProductVariantDto> {
  const basePrice = await repository.findProductBasePrice(productId);

  if (basePrice === null) {
    throw ApiError.notFound("Product not found.");
  }

  const data: VariantCreateData = {
    productId,
    sku: input.sku,
    size: input.size,
    colorName: input.colorName,
    colorCode: input.colorCode ?? null,
    priceAdjustment: input.priceAdjustment,
    stockQuantity: input.stockQuantity,
    isActive: input.isActive,
  };

  try {
    const variant = await repository.create(data);

    return toVariantDto(variant);
  } catch (error) {
    throw mapVariantWriteError(error);
  }
}

export async function updateVariant(
  id: string,
  input: UpdateVariantInput,
  repository: VariantRepository = variantRepository,
): Promise<ProductVariantDto> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Variant not found.");
  }

  const data: VariantUpdateData = {};

  if (input.sku !== undefined) {
    data.sku = input.sku;
  }

  if (input.size !== undefined) {
    data.size = input.size;
  }

  if (input.colorName !== undefined) {
    data.colorName = input.colorName;
  }

  if (input.colorCode !== undefined) {
    data.colorCode = input.colorCode;
  }

  if (input.priceAdjustment !== undefined) {
    data.priceAdjustment = input.priceAdjustment;
  }

  if (input.stockQuantity !== undefined) {
    data.stockQuantity = input.stockQuantity;
  }

  if (input.isActive !== undefined) {
    data.isActive = input.isActive;
  }

  try {
    const variant = await repository.update(id, data);

    return toVariantDto(variant);
  } catch (error) {
    throw mapVariantWriteError(error);
  }
}

export async function archiveVariant(
  id: string,
  repository: VariantRepository = variantRepository,
): Promise<void> {
  const existing = await repository.findById(id);

  if (!existing) {
    throw ApiError.notFound("Variant not found.");
  }

  try {
    await repository.update(id, { isActive: false });
  } catch (error) {
    throw mapVariantWriteError(error);
  }
}
