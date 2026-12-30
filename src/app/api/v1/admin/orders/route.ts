import { apiCollection, apiErrorResponse } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { listAdminOrders } from "@/lib/orders/admin-service";
import { adminOrderListQuerySchema } from "@/lib/orders/schemas";

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request) {
  try {
    await requireRequestAdmin(request);
    const query = parseInput(
      adminOrderListQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listAdminOrders(query);

    return privateResponse(apiCollection(result.items, result.pagination));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
