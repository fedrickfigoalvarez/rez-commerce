import {
  Prisma,
  type CartItem,
  type ProductStatus,
  type ProductVariant,
} from "@/generated/prisma/client";
import { resolveCartQuantity } from "@/lib/cart/rules";
import { prisma } from "@/lib/db/prisma";

export type CartItemVariantRecord = ProductVariant & {
  product: {
    id: string;
    name: string;
    slug: string;
    basePrice: number;
    status: ProductStatus;
  };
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

export type CartRepository = {
  addItem(params: AddCartItemParams): Promise<AddCartItemRecordResult>;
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

export const cartRepository: CartRepository = {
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
};
