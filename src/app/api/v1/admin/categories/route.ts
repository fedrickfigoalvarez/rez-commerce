import { apiCollection, apiErrorResponse } from "@/lib/api/responses";
import { paginationQuerySchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { listAdminCategories } from "@/lib/categories/service";

export async function GET(request: Request) {
  try {
    await requireRequestAdmin(request);
    const query = parseInput(
      paginationQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listAdminCategories(query);

    return apiCollection(result.items, result.pagination);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
