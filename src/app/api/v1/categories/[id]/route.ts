import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiNoContent, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { updateCategorySchema } from "@/lib/categories/schemas";
import { archiveCategory, updateCategory } from "@/lib/categories/service";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateCategorySchema, body, "body");
    const category = await updateCategory(id, input);

    return apiSuccess(category);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    await archiveCategory(id);

    return apiNoContent();
  } catch (error) {
    return apiErrorResponse(error);
  }
}
