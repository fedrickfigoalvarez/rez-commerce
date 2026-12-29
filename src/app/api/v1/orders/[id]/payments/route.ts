import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { createSnapPayment } from "@/lib/payments/service";

type OrderPaymentsRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(
  request: Request,
  context: OrderPaymentsRouteContext,
) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const payment = await createSnapPayment(user.id, id);

    return privateResponse(apiSuccess(payment));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
