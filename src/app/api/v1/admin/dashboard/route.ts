import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { requireRequestAdmin } from "@/lib/auth/guards";
import { dashboardQuerySchema } from "@/lib/dashboard/schemas";
import { getAdminDashboardSummary } from "@/lib/dashboard/service";

function privateResponse(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request) {
  try {
    await requireRequestAdmin(request);
    const query = parseInput(
      dashboardQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
      "query",
    );
    const summary = await getAdminDashboardSummary(query);

    return privateResponse(apiSuccess(summary));
  } catch (error) {
    return privateResponse(apiErrorResponse(error));
  }
}
