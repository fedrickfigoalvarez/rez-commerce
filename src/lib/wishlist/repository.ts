import {
  Prisma,
  type ProductImage,
  type ProductStatus,
  type WishlistItem,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type WishlistProductRecord = {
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
  images: ProductImage[];
};

export type WishlistItemWithProduct = WishlistItem & {
  product: WishlistProductRecord;
};

export type WishlistPageParams = {
  userId: string;
  skip: number;
  take: number;
};

export type AddWishlistItemRecordResult =
  | { status: "added"; item: WishlistItemWithProduct; created: boolean }
  | { status: "product_unavailable" };

export type WishlistRepository = {
  findPageByUser(
    params: WishlistPageParams,
  ): Promise<{ items: WishlistItemWithProduct[]; total: number }>;
  findItemIdByProduct(params: {
    userId: string;
    productId: string;
  }): Promise<string | null>;
  addItem(params: {
    userId: string;
    productId: string;
  }): Promise<AddWishlistItemRecordResult>;
  removeItem(params: { userId: string; itemId: string }): Promise<boolean>;
};

const wishlistItemInclude = {
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      basePrice: true,
      status: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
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
} satisfies Prisma.WishlistItemInclude;

const MAX_TRANSACTION_ATTEMPTS = 3;

function isRetryableWishlistTransactionError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2034" || error.code === "P2002")
  );
}

async function runAddItemTransaction(params: {
  userId: string;
  productId: string;
}): Promise<AddWishlistItemRecordResult> {
  return prisma.$transaction(
    async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: params.productId },
        select: { id: true, status: true },
      });

      if (!product || product.status !== "active") {
        return { status: "product_unavailable" };
      }

      const wishlist = await tx.wishlist.upsert({
        where: { userId: params.userId },
        create: { userId: params.userId },
        update: {},
        select: { id: true },
      });

      const existing = await tx.wishlistItem.findUnique({
        where: {
          wishlistId_productId: {
            wishlistId: wishlist.id,
            productId: params.productId,
          },
        },
        include: wishlistItemInclude,
      });

      if (existing) {
        return { status: "added", item: existing, created: false };
      }

      const item = await tx.wishlistItem.create({
        data: {
          wishlistId: wishlist.id,
          productId: params.productId,
        },
        include: wishlistItemInclude,
      });

      return { status: "added", item, created: true };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export const wishlistRepository: WishlistRepository = {
  async findPageByUser(params) {
    const where: Prisma.WishlistItemWhereInput = {
      wishlist: { userId: params.userId },
    };
    const [items, total] = await prisma.$transaction([
      prisma.wishlistItem.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: params.skip,
        take: params.take,
        include: wishlistItemInclude,
      }),
      prisma.wishlistItem.count({ where }),
    ]);

    return { items, total };
  },

  async findItemIdByProduct(params) {
    const item = await prisma.wishlistItem.findFirst({
      where: {
        productId: params.productId,
        wishlist: { userId: params.userId },
      },
      select: { id: true },
    });

    return item?.id ?? null;
  },

  async addItem(params) {
    for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
      try {
        return await runAddItemTransaction(params);
      } catch (error) {
        if (
          isRetryableWishlistTransactionError(error) &&
          attempt < MAX_TRANSACTION_ATTEMPTS
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unable to add item to wishlist.");
  },

  async removeItem(params) {
    const result = await prisma.wishlistItem.deleteMany({
      where: {
        id: params.itemId,
        wishlist: { userId: params.userId },
      },
    });

    return result.count > 0;
  },
};
