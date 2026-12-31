import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { updateReviewModerationSchema } from "@/lib/reviews/schemas";
import { updateAdminReviewStatus } from "@/lib/reviews/service";

type AdminReviewRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(
  request: Request,
  context: AdminReviewRouteContext,
) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateReviewModerationSchema, body, "body");
    const review = await updateAdminReviewStatus(id, input);

    return privateResponse(apiSuccess(review));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
