import { readJsonBody } from "@/lib/api/request";
import { apiCollection, apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { paginationQuerySchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { addWishlistItemSchema } from "@/lib/wishlist/schemas";
import { addWishlistItem, listWishlistItems } from "@/lib/wishlist/service";

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request) {
  try {
    const user = await requireRequestUser(request);
    const query = parseInput(
      paginationQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listWishlistItems(user.id, query);

    return privateResponse(apiCollection(result.items, result.pagination));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRequestUser(request);
    const body = await readJsonBody(request);
    const input = parseInput(addWishlistItemSchema, body, "body");
    const result = await addWishlistItem(user.id, input);

    return privateResponse(
      apiSuccess(result.item, result.created ? 201 : 200),
    );
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
