import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiNoContent, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestUser } from "@/lib/auth/guards";
import { updateAddressSchema } from "@/lib/addresses/schemas";
import { deleteAddress, updateAddress } from "@/lib/addresses/service";

type AddressRouteContext = {
  params: Promise<{ id: string }>;
};

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, context: AddressRouteContext) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateAddressSchema, body, "body");
    const address = await updateAddress(user.id, id, input);

    return privateResponse(apiSuccess(address));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}

export async function DELETE(request: Request, context: AddressRouteContext) {
  try {
    const user = await requireRequestUser(request);
    const { id } = parseInput(idParamSchema, await context.params, "params");
    await deleteAddress(user.id, id);

    return privateResponse(apiNoContent());
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
