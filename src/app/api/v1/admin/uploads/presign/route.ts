import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { presignProductImageUploadSchema } from "@/lib/product-images/schemas";
import { presignProductImageUpload } from "@/lib/product-images/service";

export async function POST(request: Request) {
  try {
    await requireRequestAdmin(request);
    const body = await readJsonBody(request);
    const input = parseInput(presignProductImageUploadSchema, body, "body");
    const upload = await presignProductImageUpload(input);

    return apiSuccess(upload);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
