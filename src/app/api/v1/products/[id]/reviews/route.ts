import { readJsonBody } from "@/lib/api/request";
import {
  apiCollection,
  apiErrorResponse,
  apiSuccess,
} from "@/lib/api/responses";
import { paginationQuerySchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { productIdentifierParamSchema } from "@/lib/products/schemas";
import { createReviewSchema } from "@/lib/reviews/schemas";
import {
  listProductReviews,
  submitProductReview,
} from "@/lib/reviews/service";

type ProductReviewsRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(
  request: Request,
  context: ProductReviewsRouteContext,
) {
  try {
    const { id } = parseInput(
      productIdentifierParamSchema,
      await context.params,
      "params",
    );
    const query = parseInput(
      paginationQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listProductReviews(id, query);

    return apiCollection(result.items, result.pagination);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: ProductReviewsRouteContext,
) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(
      productIdentifierParamSchema,
      await context.params,
      "params",
    );
    const body = await readJsonBody(request);
    const input = parseInput(createReviewSchema, body, "body");
    const review = await submitProductReview(user.id, id, input);

    return privateResponse(apiSuccess(review, 201));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
