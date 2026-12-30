import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { getOrderPaymentStatus } from "@/lib/payments/status-service";

type OrderPaymentStatusRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(
  request: Request,
  context: OrderPaymentStatusRouteContext,
) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const status = await getOrderPaymentStatus(user.id, id);

    return privateResponse(apiSuccess(status));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
