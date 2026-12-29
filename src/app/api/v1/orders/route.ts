import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { checkoutSchema } from "@/lib/orders/schemas";
import { createOrder } from "@/lib/orders/service";

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  try {
    const user = await requireRequestUser(request);
    const body = await readJsonBody(request);
    const input = parseInput(checkoutSchema, body, "body");
    const order = await createOrder(user.id, input);

    return privateResponse(apiSuccess(order, 201));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
