import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { confirmProductImageUploadSchema } from "@/lib/product-images/schemas";
import { confirmProductImageUpload } from "@/lib/product-images/service";

export async function POST(request: Request) {
  try {
    await requireRequestAdmin(request);
    const body = await readJsonBody(request);
    const input = parseInput(confirmProductImageUploadSchema, body, "body");
    const image = await confirmProductImageUpload(input);

    return apiSuccess(image, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
