import { ApiError } from "@/lib/api/errors";

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type");
  const mediaType = contentType?.split(";")[0]?.trim().toLowerCase();

  if (mediaType !== "application/json") {
    throw new ApiError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Content-Type must be application/json.",
    );
  }

  try {
    return await request.json();
  } catch {
    throw ApiError.validation([
      { field: "body", message: "Request body must be valid JSON." },
    ]);
  }
}
