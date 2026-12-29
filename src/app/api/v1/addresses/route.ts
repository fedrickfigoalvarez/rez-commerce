import { readJsonBody } from "@/lib/api/request";
import { apiCollection, apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { paginationQuerySchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { createAddressSchema } from "@/lib/addresses/schemas";
import { createAddress, listAddresses } from "@/lib/addresses/service";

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
    const result = await listAddresses(user.id, query);

    return privateResponse(
      apiCollection(result.items, result.pagination),
    );
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRequestUser(request);
    const body = await readJsonBody(request);
    const input = parseInput(createAddressSchema, body, "body");
    const address = await createAddress(user.id, input);

    return privateResponse(apiSuccess(address, 201));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
