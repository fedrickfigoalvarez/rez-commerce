import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { getAdminProduct } from "@/lib/products/service";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(_request);
    const { id } = parseInput(idParamSchema, await params, "params");
    const product = await getAdminProduct(id);

    return apiSuccess(product);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
