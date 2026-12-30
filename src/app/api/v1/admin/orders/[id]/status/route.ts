import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { updateAdminOrderStatus } from "@/lib/orders/admin-service";
import { updateAdminOrderStatusSchema } from "@/lib/orders/schemas";

type AdminOrderStatusRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(
  request: Request,
  context: AdminOrderStatusRouteContext,
) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateAdminOrderStatusSchema, body, "body");
    const order = await updateAdminOrderStatus(id, input);

    return privateResponse(apiSuccess(order));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
