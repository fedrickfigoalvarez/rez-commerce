import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiNoContent, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import {
  productIdentifierParamSchema,
  updateProductSchema,
} from "@/lib/products/schemas";
import {
  archiveProduct,
  getPublicProduct,
  updateProduct,
} from "@/lib/products/service";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = parseInput(
      productIdentifierParamSchema,
      await params,
      "params",
    );
    const product = await getPublicProduct(id);

    return apiSuccess(product);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(updateProductSchema, body, "body");
    const product = await updateProduct(id, input);

    return apiSuccess(product);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    await archiveProduct(id);

    return apiNoContent();
  } catch (error) {
    return apiErrorResponse(error);
  }
}
