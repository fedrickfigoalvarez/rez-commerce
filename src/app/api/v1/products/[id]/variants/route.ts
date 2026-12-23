import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { idParamSchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { createVariantSchema } from "@/lib/variants/schemas";
import { createVariant } from "@/lib/variants/service";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: RouteParams) {
  try {
    await requireRequestAdmin(request);
    const { id } = parseInput(idParamSchema, await params, "params");
    const body = await readJsonBody(request);
    const input = parseInput(createVariantSchema, body, "body");
    const variant = await createVariant(id, input);

    return apiSuccess(variant, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
