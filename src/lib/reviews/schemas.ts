import { z } from "zod";
import { paginationQuerySchema } from "@/lib/api/schemas";

export const MIN_REVIEW_CONTENT_LENGTH = 10;
export const MAX_REVIEW_CONTENT_LENGTH = 1000;
export const MAX_ADMIN_REVIEW_SEARCH_LENGTH = 100;

export const reviewStatusSchema = z.enum(["published", "hidden"]);

export const createReviewSchema = z.object({
  rating: z
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be at least 1.")
    .max(5, "Rating must be at most 5."),
  content: z
    .string()
    .trim()
    .min(
      MIN_REVIEW_CONTENT_LENGTH,
      `Review must be at least ${MIN_REVIEW_CONTENT_LENGTH} characters.`,
    )
    .max(
      MAX_REVIEW_CONTENT_LENGTH,
      `Review must be ${MAX_REVIEW_CONTENT_LENGTH} characters or fewer.`,
    ),
});

export const adminReviewListQuerySchema = paginationQuerySchema.extend({
  status: reviewStatusSchema.optional(),
  q: z
    .string()
    .trim()
    .max(
      MAX_ADMIN_REVIEW_SEARCH_LENGTH,
      `Search query must be ${MAX_ADMIN_REVIEW_SEARCH_LENGTH} characters or fewer.`,
    )
    .optional(),
});

export const updateReviewModerationSchema = z.object({
  status: reviewStatusSchema,
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type AdminReviewListQuery = z.infer<
  typeof adminReviewListQuerySchema
>;
export type UpdateReviewModerationInput = z.infer<
  typeof updateReviewModerationSchema
>;
