import type { ProductStatus } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
  type PaginationQuery,
} from "@/lib/api/schemas";
import {
  toProductImageDto,
  type ProductImageDto,
} from "@/lib/product-images/dto";
import {
  wishlistRepository,
  type WishlistItemWithProduct,
  type WishlistRepository,
} from "@/lib/wishlist/repository";
import type { AddWishlistItemInput } from "@/lib/wishlist/schemas";

export type WishlistProductDto = {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  status: ProductStatus;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  primaryImage: Pick<ProductImageDto, "id" | "publicUrl" | "altText"> | null;
};

export type WishlistItemDto = {
  id: string;
  productId: string;
  createdAt: string;
  product: WishlistProductDto;
};

export type WishlistList = {
  items: WishlistItemDto[];
  pagination: PaginationMeta;
};

export type AddWishlistItemResult = {
  item: WishlistItemDto;
  created: boolean;
};

function toWishlistItemDto(item: WishlistItemWithProduct): WishlistItemDto {
  const primaryImage = item.product.images[0];
  const primaryImageDto = primaryImage ? toProductImageDto(primaryImage) : null;

  return {
    id: item.id,
    productId: item.productId,
    createdAt: item.createdAt.toISOString(),
    product: {
      id: item.product.id,
      name: item.product.name,
      slug: item.product.slug,
      basePrice: item.product.basePrice,
      status: item.product.status,
      category: {
        id: item.product.category.id,
        name: item.product.category.name,
        slug: item.product.category.slug,
      },
      primaryImage: primaryImageDto
        ? {
            id: primaryImageDto.id,
            publicUrl: primaryImageDto.publicUrl,
            altText: primaryImageDto.altText,
          }
        : null,
    },
  };
}

export async function listWishlistItems(
  userId: string,
  query: PaginationQuery,
  repository: WishlistRepository = wishlistRepository,
): Promise<WishlistList> {
  const { items, total } = await repository.findPageByUser({
    userId,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: items.map(toWishlistItemDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function addWishlistItem(
  userId: string,
  input: AddWishlistItemInput,
  repository: WishlistRepository = wishlistRepository,
): Promise<AddWishlistItemResult> {
  const result = await repository.addItem({
    userId,
    productId: input.productId,
  });

  if (result.status === "product_unavailable") {
    throw ApiError.notFound("Product is not available.");
  }

  return {
    item: toWishlistItemDto(result.item),
    created: result.created,
  };
}

export async function removeWishlistItem(
  userId: string,
  itemId: string,
  repository: WishlistRepository = wishlistRepository,
): Promise<void> {
  const removed = await repository.removeItem({ userId, itemId });

  if (!removed) {
    throw ApiError.notFound("Wishlist item not found.");
  }
}

export async function getWishlistItemIdForProduct(
  userId: string,
  productId: string,
  repository: WishlistRepository = wishlistRepository,
): Promise<string | null> {
  return repository.findItemIdByProduct({ userId, productId });
}
