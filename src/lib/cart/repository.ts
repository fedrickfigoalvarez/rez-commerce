import {
  Prisma,
  type CartItem,
  type ProductImage,
  type ProductStatus,
  type ProductVariant,
} from "@/generated/prisma/client";
import { resolveCartQuantity } from "@/lib/cart/rules";
import { prisma } from "@/lib/db/prisma";

export type CartItemProductRecord = {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  status: ProductStatus;
  images: ProductImage[];
};

export type CartItemVariantRecord = ProductVariant & {
  product: CartItemProductRecord;
};

export type CartItemWithDetails = CartItem & {
  variant: CartItemVariantRecord;
};

export type AddCartItemParams = {
  userId: string;
  variantId: string;
  quantity: number;
};

export type AddCartItemRecordResult =
  | { status: "added"; item: CartItemWithDetails; created: boolean }
  | { status: "variant_unavailable" }
  | {
      status: "insufficient_stock";
      available: number;
      currentQuantity: number;
    };

export type UpdateCartItemRecordResult =
  | { status: "updated"; item: CartItemWithDetails }
  | { status: "not_found" }
  | { status: "variant_unavailable" }
  | { status: "insufficient_stock"; available: number };

export type CartRepository = {
  findItems(userId: string): Promise<CartItemWithDetails[]>;
  addItem(params: AddCartItemParams): Promise<AddCartItemRecordResult>;
  updateItem(params: {
    userId: string;
    itemId: string;
    quantity: number;
  }): Promise<UpdateCartItemRecordResult>;
  removeItem(params: { userId: string; itemId: string }): Promise<boolean>;
};

const cartItemInclude = {
  variant: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          basePrice: true,
          status: true,
          images: {
            orderBy: [
              { isPrimary: "desc" },
              { sortOrder: "asc" },
              { createdAt: "asc" },
            ],
            take: 1,
          },
        },
      },
    },
  },
} satisfies Prisma.CartItemInclude;

const MAX_TRANSACTION_ATTEMPTS = 3;

function isRetryableCartTransactionError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2034" || error.code === "P2002")
  );
}

async function runAddItemTransaction(
  params: AddCartItemParams,
): Promise<AddCartItemRecordResult> {
  return prisma.$transaction(
    async (tx) => {
      const variant = await tx.productVariant.findUnique({
        where: { id: params.variantId },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              basePrice: true,
              status: true,
              images: {
                orderBy: [
                  { isPrimary: "desc" },
                  { sortOrder: "asc" },
                  { createdAt: "asc" },
                ],
                take: 1,
              },
            },
          },
        },
      });

      if (
        !variant ||
        !variant.isActive ||
        variant.product.status !== "active"
      ) {
        return { status: "variant_unavailable" };
      }

      const cart = await tx.cart.upsert({
        where: { userId: params.userId },
        create: { userId: params.userId },
        update: {},
        select: { id: true },
      });
      const existing = await tx.cartItem.findUnique({
        where: {
          cartId_variantId: {
            cartId: cart.id,
            variantId: params.variantId,
          },
        },
      });
      const quantityResult = resolveCartQuantity({
        currentQuantity: existing?.quantity ?? 0,
        requestedQuantity: params.quantity,
        stockQuantity: variant.stockQuantity,
      });

      if (!quantityResult.ok) {
        return {
          status: "insufficient_stock",
          available: quantityResult.available,
          currentQuantity: quantityResult.currentQuantity,
        };
      }

      if (existing) {
        const item = await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: quantityResult.nextQuantity },
          include: cartItemInclude,
        });

        return { status: "added", item, created: false };
      }

      const item = await tx.cartItem.create({
        data: {
          cartId: cart.id,
          variantId: params.variantId,
          quantity: quantityResult.nextQuantity,
        },
        include: cartItemInclude,
      });

      return { status: "added", item, created: true };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

async function runUpdateItemTransaction(params: {
  userId: string;
  itemId: string;
  quantity: number;
}): Promise<UpdateCartItemRecordResult> {
  return prisma.$transaction(
    async (tx) => {
      const item = await tx.cartItem.findFirst({
        where: {
          id: params.itemId,
          cart: { userId: params.userId },
        },
        include: cartItemInclude,
      });

      if (!item) {
        return { status: "not_found" };
      }

      if (!item.variant.isActive || item.variant.product.status !== "active") {
        return { status: "variant_unavailable" };
      }

      const quantityResult = resolveCartQuantity({
        currentQuantity: 0,
        requestedQuantity: params.quantity,
        stockQuantity: item.variant.stockQuantity,
      });

      if (!quantityResult.ok) {
        return {
          status: "insufficient_stock",
          available: quantityResult.available,
        };
      }

      const updatedItem = await tx.cartItem.update({
        where: { id: item.id },
        data: { quantity: quantityResult.nextQuantity },
        include: cartItemInclude,
      });

      return { status: "updated", item: updatedItem };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export const cartRepository: CartRepository = {
  async findItems(userId) {
    const cart = await prisma.cart.findUnique({
      where: { userId },
      select: {
        items: {
          orderBy: { createdAt: "asc" },
          include: cartItemInclude,
        },
      },
    });

    return cart?.items ?? [];
  },

  async addItem(params) {
    for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
      try {
        return await runAddItemTransaction(params);
      } catch (error) {
        if (
          isRetryableCartTransactionError(error) &&
          attempt < MAX_TRANSACTION_ATTEMPTS
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unable to add item to cart.");
  },

  async updateItem(params) {
    for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
      try {
        return await runUpdateItemTransaction(params);
      } catch (error) {
        if (
          isRetryableCartTransactionError(error) &&
          attempt < MAX_TRANSACTION_ATTEMPTS
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unable to update cart item.");
  },

  async removeItem(params) {
    const result = await prisma.cartItem.deleteMany({
      where: {
        id: params.itemId,
        cart: { userId: params.userId },
      },
    });

    return result.count > 0;
  },
};
