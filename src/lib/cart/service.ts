import { ApiError } from "@/lib/api/errors";
import {
  cartRepository,
  type CartItemWithDetails,
  type CartRepository,
} from "@/lib/cart/repository";
import {
  toProductImageDto,
  type ProductImageDto,
} from "@/lib/product-images/dto";
import type {
  AddCartItemInput,
  UpdateCartItemInput,
} from "@/lib/cart/schemas";

export type CartItemVariantDto = {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  colorCode: string | null;
  finalPrice: number;
  stockQuantity: number;
  isActive: boolean;
};

export type CartItemProductDto = {
  id: string;
  name: string;
  slug: string;
  primaryImage: Pick<ProductImageDto, "id" | "publicUrl" | "altText"> | null;
};

export type CartItemDto = {
  id: string;
  cartId: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  variant: CartItemVariantDto;
  product: CartItemProductDto;
};

export type AddCartItemResult = {
  item: CartItemDto;
  created: boolean;
};

export type CartDto = {
  items: CartItemDto[];
  totalItems: number;
  subtotal: number;
};

function toCartItemDto(item: CartItemWithDetails): CartItemDto {
  const unitPrice =
    item.variant.product.basePrice + item.variant.priceAdjustment;
  const primaryImage = item.variant.product.images[0];
  const primaryImageDto = primaryImage ? toProductImageDto(primaryImage) : null;
  const primaryImageSummary = primaryImageDto
    ? {
        id: primaryImageDto.id,
        publicUrl: primaryImageDto.publicUrl,
        altText: primaryImageDto.altText,
      }
    : null;

  return {
    id: item.id,
    cartId: item.cartId,
    variantId: item.variantId,
    quantity: item.quantity,
    unitPrice,
    lineTotal: unitPrice * item.quantity,
    variant: {
      id: item.variant.id,
      productId: item.variant.productId,
      sku: item.variant.sku,
      size: item.variant.size,
      colorName: item.variant.colorName,
      colorCode: item.variant.colorCode,
      finalPrice: unitPrice,
      stockQuantity: item.variant.stockQuantity,
      isActive: item.variant.isActive,
    },
    product: {
      id: item.variant.product.id,
      name: item.variant.product.name,
      slug: item.variant.product.slug,
      primaryImage: primaryImageSummary,
    },
  };
}

export async function addCartItem(
  userId: string,
  input: AddCartItemInput,
  repository: CartRepository = cartRepository,
): Promise<AddCartItemResult> {
  const result = await repository.addItem({
    userId,
    variantId: input.variantId,
    quantity: input.quantity,
  });

  if (result.status === "variant_unavailable") {
    throw ApiError.notFound("Product variant is not available.");
  }

  if (result.status === "insufficient_stock") {
    const remaining = Math.max(
      result.available - result.currentQuantity,
      0,
    );

    throw ApiError.conflict(
      remaining === 0
        ? "This product variant is out of stock."
        : `Only ${remaining} ${
            remaining === 1 ? "unit is" : "units are"
          } available.`,
    );
  }

  return {
    item: toCartItemDto(result.item),
    created: result.created,
  };
}

export async function getCart(
  userId: string,
  repository: CartRepository = cartRepository,
): Promise<CartDto> {
  const items = (await repository.findItems(userId)).map(toCartItemDto);

  return {
    items,
    totalItems: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: items.reduce((total, item) => total + item.lineTotal, 0),
  };
}

export async function updateCartItem(
  userId: string,
  itemId: string,
  input: UpdateCartItemInput,
  repository: CartRepository = cartRepository,
): Promise<CartItemDto> {
  const result = await repository.updateItem({
    userId,
    itemId,
    quantity: input.quantity,
  });

  if (result.status === "not_found") {
    throw ApiError.notFound("Cart item not found.");
  }

  if (result.status === "variant_unavailable") {
    throw ApiError.notFound("Product variant is not available.");
  }

  if (result.status === "insufficient_stock") {
    throw ApiError.conflict(
      result.available === 0
        ? "This product variant is out of stock."
        : `Only ${result.available} ${
            result.available === 1 ? "unit is" : "units are"
          } available.`,
    );
  }

  return toCartItemDto(result.item);
}

export async function removeCartItem(
  userId: string,
  itemId: string,
  repository: CartRepository = cartRepository,
): Promise<void> {
  const removed = await repository.removeItem({ userId, itemId });

  if (!removed) {
    throw ApiError.notFound("Cart item not found.");
  }
}
