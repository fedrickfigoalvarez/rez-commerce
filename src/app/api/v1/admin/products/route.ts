import { apiCollection, apiErrorResponse } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { adminProductListQuerySchema } from "@/lib/products/schemas";
import { listAdminProducts } from "@/lib/products/service";

export async function GET(request: Request) {
  try {
    await requireRequestAdmin(request);
    const query = parseInput(
      adminProductListQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listAdminProducts(query);

    return apiCollection(result.items, result.pagination);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
