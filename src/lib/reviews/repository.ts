import {
  Prisma,
  type Review,
  type ReviewStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type ReviewWithDetails = Review & {
  user: {
    id: string;
    name: string;
    email: string;
  };
  product: {
    id: string;
    name: string;
    slug: string;
  };
};

export type ReviewCreateData = {
  userId: string;
  productId: string;
  rating: number;
  content: string;
};

export type CreateReviewRecordResult =
  | { status: "created"; review: ReviewWithDetails }
  | { status: "duplicate" };

export type PublicReviewPageParams = {
  productId: string;
  skip: number;
  take: number;
};

export type AdminReviewPageParams = {
  skip: number;
  take: number;
  status?: ReviewStatus;
  q?: string;
};

export type ReviewRepository = {
  findActiveProductByIdentifier(
    identifier: string,
  ): Promise<{ id: string; name: string; slug: string } | null>;
  hasDeliveredPurchase(params: {
    userId: string;
    productId: string;
  }): Promise<boolean>;
  create(data: ReviewCreateData): Promise<CreateReviewRecordResult>;
  findPublicPageByProduct(
    params: PublicReviewPageParams,
  ): Promise<{ items: ReviewWithDetails[]; total: number }>;
  findAdminPage(
    params: AdminReviewPageParams,
  ): Promise<{ items: ReviewWithDetails[]; total: number }>;
  updateStatus(params: {
    reviewId: string;
    status: ReviewStatus;
  }): Promise<ReviewWithDetails | null>;
};

const reviewInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.ReviewInclude;

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function buildAdminReviewWhere(
  params: AdminReviewPageParams,
): Prisma.ReviewWhereInput {
  const where: Prisma.ReviewWhereInput = {};

  if (params.status) {
    where.status = params.status;
  }

  if (params.q) {
    where.OR = [
      { content: { contains: params.q, mode: "insensitive" } },
      {
        product: {
          is: {
            OR: [
              { name: { contains: params.q, mode: "insensitive" } },
              { slug: { contains: params.q, mode: "insensitive" } },
            ],
          },
        },
      },
      {
        user: {
          is: {
            OR: [
              { name: { contains: params.q, mode: "insensitive" } },
              { email: { contains: params.q, mode: "insensitive" } },
            ],
          },
        },
      },
    ];
  }

  return where;
}

export const reviewRepository: ReviewRepository = {
  findActiveProductByIdentifier(identifier) {
    return prisma.product.findFirst({
      where: {
        status: "active",
        OR: [{ id: identifier }, { slug: identifier }],
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });
  },

  async hasDeliveredPurchase(params) {
    const orderItem = await prisma.orderItem.findFirst({
      where: {
        productId: params.productId,
        order: {
          userId: params.userId,
          status: "delivered",
        },
      },
      select: { id: true },
    });

    return orderItem !== null;
  },

  async create(data) {
    try {
      const review = await prisma.review.create({
        data,
        include: reviewInclude,
      });

      return { status: "created", review };
    } catch (error) {
      if (isPrismaErrorCode(error, "P2002")) {
        return { status: "duplicate" };
      }

      throw error;
    }
  },

  async findPublicPageByProduct(params) {
    const where: Prisma.ReviewWhereInput = {
      productId: params.productId,
      status: "published",
    };
    const [items, total] = await prisma.$transaction([
      prisma.review.findMany({
        where,
        include: reviewInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: params.skip,
        take: params.take,
      }),
      prisma.review.count({ where }),
    ]);

    return { items, total };
  },

  async findAdminPage(params) {
    const where = buildAdminReviewWhere(params);
    const [items, total] = await prisma.$transaction([
      prisma.review.findMany({
        where,
        include: reviewInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: params.skip,
        take: params.take,
      }),
      prisma.review.count({ where }),
    ]);

    return { items, total };
  },

  async updateStatus(params) {
    try {
      return await prisma.review.update({
        where: { id: params.reviewId },
        data: { status: params.status },
        include: reviewInclude,
      });
    } catch (error) {
      if (isPrismaErrorCode(error, "P2025")) {
        return null;
      }

      throw error;
    }
  },
};
