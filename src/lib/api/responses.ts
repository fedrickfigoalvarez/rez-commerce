import { ApiError, toApiError, type ApiErrorDetail } from "@/lib/api/errors";
import type { PaginationMeta } from "@/lib/api/schemas";

export type ApiSuccessResponse<T> = {
  success: true;
  data: T;
};

export type ApiCollectionResponse<T> = {
  success: true;
  data: T[];
  meta: {
    pagination: PaginationMeta;
  };
};

export type ApiErrorResponse = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
};

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
};

function jsonResponse(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: JSON_HEADERS });
}

export function apiSuccess<T>(data: T, status: 200 | 201 = 200): Response {
  const body: ApiSuccessResponse<T> = { success: true, data };

  return jsonResponse(body, status);
}

export function apiCollection<T>(
  data: T[],
  pagination: PaginationMeta,
): Response {
  const body: ApiCollectionResponse<T> = {
    success: true,
    data,
    meta: { pagination },
  };

  return jsonResponse(body, 200);
}

export function apiNoContent(): Response {
  return new Response(null, { status: 204 });
}

export function apiErrorResponse(error: unknown): Response {
  if (!(error instanceof ApiError)) {
    const mappedError = toApiError(error);

    if (mappedError.code === "INTERNAL_ERROR") {
      console.error("Unhandled API error:", error);
    }
  }

  const apiError = toApiError(error);
  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: apiError.code,
      message: apiError.message,
      ...(apiError.details ? { details: apiError.details } : {}),
    },
  };

  return jsonResponse(body, apiError.status);
}
