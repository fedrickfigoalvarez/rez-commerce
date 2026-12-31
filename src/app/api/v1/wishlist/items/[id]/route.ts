import { apiErrorResponse, apiNoContent } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { removeWishlistItem } from "@/lib/wishlist/service";

type WishlistItemRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function DELETE(request: Request, context: WishlistItemRouteContext) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    await removeWishlistItem(user.id, id);

    return privateResponse(apiNoContent());
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
