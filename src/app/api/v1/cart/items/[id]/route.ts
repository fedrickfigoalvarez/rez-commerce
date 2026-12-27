import { apiErrorResponse, apiNoContent, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { readJsonBody } from "@/lib/api/request";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { updateCartItemSchema } from "@/lib/cart/schemas";
import { removeCartItem, updateCartItem } from "@/lib/cart/service";

type CartItemRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, context: CartItemRouteContext) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateCartItemSchema, body, "body");
    const item = await updateCartItem(user.id, id, input);

    return privateResponse(apiSuccess(item));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}

export async function DELETE(request: Request, context: CartItemRouteContext) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    await removeCartItem(user.id, id);

    return privateResponse(apiNoContent());
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
