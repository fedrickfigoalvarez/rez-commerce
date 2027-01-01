import { apiCollection, apiErrorResponse } from "@/lib/api/responses";
import { paginationQuerySchema } from "@/lib/api/schemas";
import { parseInput } from "@/lib/api/validation";
import { listBestSellingProducts } from "@/lib/products/service";

export async function GET(request: Request) {
  try {
    const query = parseInput(
      paginationQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listBestSellingProducts(query);

    return apiCollection(result.items, result.pagination);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
