import { readJsonBody } from "@/lib/api/request";
import { apiCollection, apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { paginationQuerySchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { createCategorySchema } from "@/lib/categories/schemas";
import { createCategory, listActiveCategories } from "@/lib/categories/service";

export async function GET(request: Request) {
  try {
    const query = parseInput(
      paginationQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listActiveCategories(query);

    return apiCollection(result.items, result.pagination);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireRequestAdmin(request);
    const body = await readJsonBody(request);
    const input = parseInput(createCategorySchema, body, "body");
    const category = await createCategory(input);

    return apiSuccess(category, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
