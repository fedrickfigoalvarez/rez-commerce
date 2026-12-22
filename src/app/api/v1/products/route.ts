import { readJsonBody } from "@/lib/api/request";
import { apiCollection, apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import {
  createProductSchema,
  productListQuerySchema,
} from "@/lib/products/schemas";
import { createProduct, listPublicProducts } from "@/lib/products/service";

export async function GET(request: Request) {
  try {
    const query = parseInput(
      productListQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const result = await listPublicProducts(query);

    return apiCollection(result.items, result.pagination);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireRequestAdmin(request);
    const body = await readJsonBody(request);
    const input = parseInput(createProductSchema, body, "body");
    const product = await createProduct(input);

    return apiSuccess(product, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
