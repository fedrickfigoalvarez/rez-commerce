import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { requireRequestUser } from "@/lib/auth/guards";
import { getCart } from "@/lib/cart/service";

export async function GET(request: Request) {
  try {
    const user = await requireRequestUser(request);
    const cart = await getCart(user.id);
    const response = apiSuccess(cart);

    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    const response = apiErrorResponse(error);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}
