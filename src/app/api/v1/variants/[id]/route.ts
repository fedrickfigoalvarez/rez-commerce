import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiNoContent, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { updateVariantSchema } from "@/lib/variants/schemas";
import { archiveVariant, updateVariant } from "@/lib/variants/service";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateVariantSchema, body, "body");
    const variant = await updateVariant(id, input);

    return apiSuccess(variant);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    await archiveVariant(id);

    return apiNoContent();
  } catch (error) {
    return apiErrorResponse(error);
  }
}
