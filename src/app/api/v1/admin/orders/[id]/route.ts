import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { getAdminOrderById } from "@/lib/orders/admin-service";

type AdminOrderRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request, context: AdminOrderRouteContext) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const order = await getAdminOrderById(id);

    return privateResponse(apiSuccess(order));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
