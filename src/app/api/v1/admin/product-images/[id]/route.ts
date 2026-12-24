import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiNoContent, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { updateProductImageSchema } from "@/lib/product-images/schemas";
import {
  removeProductImage,
  updateProductImage,
} from "@/lib/product-images/service";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateProductImageSchema, body, "body");
    const image = await updateProductImage(id, input);

    return apiSuccess(image);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    await removeProductImage(id);

    return apiNoContent();
  } catch (error) {
    return apiErrorResponse(error);
  }
}
