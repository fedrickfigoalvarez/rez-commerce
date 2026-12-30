import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { getOrderById } from "@/lib/orders/service";

type OrderRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request, context: OrderRouteContext) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const order = await getOrderById(user.id, user.role, id);

    return privateResponse(apiSuccess(order));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
