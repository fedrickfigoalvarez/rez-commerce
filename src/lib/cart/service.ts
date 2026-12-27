import { ApiError } from "@/lib/api/errors";
import {
  cartRepository,
  type CartItemWithDetails,
  type CartRepository,
} from "@/lib/cart/repository";
import type { AddCartItemInput } from "@/lib/cart/schemas";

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

function toCartItemDto(item: CartItemWithDetails): CartItemDto {
  const unitPrice =
    item.variant.product.basePrice + item.variant.priceAdjustment;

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
