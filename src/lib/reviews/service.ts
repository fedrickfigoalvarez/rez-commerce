import type { ReviewStatus } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
  type PaginationQuery,
} from "@/lib/api/schemas";
import {
  reviewRepository,
  type ReviewRepository,
  type ReviewWithDetails,
} from "@/lib/reviews/repository";
import type {
  AdminReviewListQuery,
  CreateReviewInput,
  UpdateReviewModerationInput,
} from "@/lib/reviews/schemas";

export type ReviewAuthorDto = {
  id: string;
  name: string;
};

export type PublicReviewDto = {
  id: string;
  productId: string;
  rating: number;
  content: string;
  author: ReviewAuthorDto;
  createdAt: string;
  updatedAt: string;
};

export type AdminReviewDto = {
  id: string;
  productId: string;
  rating: number;
  content: string;
  status: ReviewStatus;
  customer: {
    id: string;
    name: string;
    email: string;
  };
  product: {
    id: string;
    name: string;
    slug: string;
  };
  createdAt: string;
  updatedAt: string;
};

export type ReviewList = {
  items: PublicReviewDto[];
  pagination: PaginationMeta;
};

export type AdminReviewList = {
  items: AdminReviewDto[];
  pagination: PaginationMeta;
};

function toPublicReviewDto(review: ReviewWithDetails): PublicReviewDto {
  return {
    id: review.id,
    productId: review.productId,
    rating: review.rating,
    content: review.content,
    author: {
      id: review.user.id,
      name: review.user.name,
    },
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
  };
}

function toAdminReviewDto(review: ReviewWithDetails): AdminReviewDto {
  return {
    id: review.id,
    productId: review.productId,
    rating: review.rating,
    content: review.content,
    status: review.status,
    customer: {
      id: review.user.id,
      name: review.user.name,
      email: review.user.email,
    },
    product: {
      id: review.product.id,
      name: review.product.name,
      slug: review.product.slug,
    },
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
  };
}

async function requireActiveProduct(
  identifier: string,
  repository: ReviewRepository,
): Promise<{ id: string; name: string; slug: string }> {
  const product = await repository.findActiveProductByIdentifier(identifier);

  if (!product) {
    throw ApiError.notFound("Product not found.");
  }

  return product;
}

export async function listProductReviews(
  identifier: string,
  query: PaginationQuery,
  repository: ReviewRepository = reviewRepository,
): Promise<ReviewList> {
  const product = await requireActiveProduct(identifier, repository);
  const { items, total } = await repository.findPublicPageByProduct({
    productId: product.id,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: items.map(toPublicReviewDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function submitProductReview(
  userId: string,
  identifier: string,
  input: CreateReviewInput,
  repository: ReviewRepository = reviewRepository,
): Promise<PublicReviewDto> {
  const product = await requireActiveProduct(identifier, repository);
  const isEligible = await repository.hasDeliveredPurchase({
    userId,
    productId: product.id,
  });

  if (!isEligible) {
    throw ApiError.forbidden(
      "Only customers with a delivered order for this product can submit a review.",
    );
  }

  const result = await repository.create({
    userId,
    productId: product.id,
    rating: input.rating,
    content: input.content,
  });

  if (result.status === "duplicate") {
    throw ApiError.conflict("You have already reviewed this product.");
  }

  return toPublicReviewDto(result.review);
}

export async function listAdminReviews(
  query: AdminReviewListQuery,
  repository: ReviewRepository = reviewRepository,
): Promise<AdminReviewList> {
  const { items, total } = await repository.findAdminPage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    status: query.status,
    q: query.q,
  });

  return {
    items: items.map(toAdminReviewDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function updateAdminReviewStatus(
  reviewId: string,
  input: UpdateReviewModerationInput,
  repository: ReviewRepository = reviewRepository,
): Promise<AdminReviewDto> {
  const review = await repository.updateStatus({
    reviewId,
    status: input.status,
  });

  if (!review) {
    throw ApiError.notFound("Review not found.");
  }

  return toAdminReviewDto(review);
}
