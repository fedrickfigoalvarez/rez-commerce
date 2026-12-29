import { readJsonBody } from "@/lib/api/request";
import { apiErrorResponse, apiSuccess } from "@/lib/api/responses";
import { parseInput } from "@/lib/api/validation";
import { midtransNotificationSchema } from "@/lib/payments/schemas";
import { processMidtransNotification } from "@/lib/payments/service";

function noStoreResponse(response: Response): Response {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const input = parseInput(
      midtransNotificationSchema,
      body,
      "body",
    );
    const result = await processMidtransNotification(input);

    return noStoreResponse(apiSuccess(result));
  } catch (error) {
    return noStoreResponse(apiErrorResponse(error));
  }
}
