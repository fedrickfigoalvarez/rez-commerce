import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { addCartItemSchema } from "@/lib/cart/schemas";
import { addCartItem } from "@/lib/cart/service";

export async function POST(request: Request) {
  try {
    const user = await requireRequestUser(request);
    const body = await readJsonBody(request);
    const input = parseInput(addCartItemSchema, body, "body");
    const result = await addCartItem(user.id, input);

    return apiSuccess(result.item, result.created ? 201 : 200);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
