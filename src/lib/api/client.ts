import { unstable_rethrow } from "next/navigation";
import type { PaginationMeta } from "@/lib/api/schemas";

export type ApiClientErrorDetail = {
  field?: string;
  message: string;
};

type ApiErrorEnvelope = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiClientErrorDetail[];
  };
};

type ApiSuccessEnvelope<T> = {
  success: true;
  data: T;
};

type ApiCollectionEnvelope<T> = {
  success: true;
  data: T[];
  meta: {
    pagination: PaginationMeta;
  };
};

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: ApiClientErrorDetail[];

  constructor(
    code: string,
    message: string,
    status: number,
    details: ApiClientErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as {
    success?: unknown;
    error?: {
      code?: unknown;
      message?: unknown;
      details?: unknown;
    };
  };

  return (
    candidate.success === false &&
    typeof candidate.error === "object" &&
    candidate.error !== null &&
    typeof candidate.error.code === "string" &&
    typeof candidate.error.message === "string"
  );
}

async function parseResponse(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function request(
  url: string,
  init: RequestInit = {},
): Promise<unknown> {
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(url, {
      credentials: "same-origin",
      ...init,
      headers,
    });
  } catch (error) {
    unstable_rethrow(error);

    throw new ApiClientError(
      "NETWORK_ERROR",
      "Unable to reach the server. Check your connection and try again.",
      0,
    );
  }

  if (response.status === 204) {
    return null;
  }

  const body = await parseResponse(response);

  if (!response.ok) {
    if (isErrorEnvelope(body)) {
      throw new ApiClientError(
        body.error.code,
        body.error.message,
        response.status,
        body.error.details ?? [],
      );
    }

    throw new ApiClientError(
      "UNKNOWN_ERROR",
      "The request failed. Please try again.",
      response.status,
    );
  }

  return body;
}

export async function apiRequest<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const body = await request(url, init);

  if (
    typeof body !== "object" ||
    body === null ||
    (body as { success?: unknown }).success !== true
  ) {
    throw new ApiClientError(
      "INVALID_RESPONSE",
      "The server returned an unexpected response.",
      500,
    );
  }

  return (body as ApiSuccessEnvelope<T>).data;
}

export async function apiCollectionRequest<T>(
  url: string,
  init: RequestInit = {},
): Promise<{ data: T[]; pagination: PaginationMeta }> {
  const body = await request(url, init);

  if (
    typeof body !== "object" ||
    body === null ||
    (body as { success?: unknown }).success !== true ||
    !Array.isArray((body as { data?: unknown }).data)
  ) {
    throw new ApiClientError(
      "INVALID_RESPONSE",
      "The server returned an unexpected response.",
      500,
    );
  }

  const envelope = body as ApiCollectionEnvelope<T>;

  return {
    data: envelope.data,
    pagination: envelope.meta.pagination,
  };
}

export async function apiRequestNoContent(
  url: string,
  init: RequestInit = {},
): Promise<void> {
  await request(url, init);
}

export function fieldErrorsFromApiError(
  error: unknown,
  source: "body" = "body",
): Record<string, string> {
  if (!(error instanceof ApiClientError)) {
    return {};
  }

  const prefix = `${source}.`;
  const errors: Record<string, string> = {};

  for (const detail of error.details) {
    if (!detail.field) {
      continue;
    }

    const field = detail.field.startsWith(prefix)
      ? detail.field.slice(prefix.length)
      : detail.field;
    const normalizedField = field.replace(/\[(\d+)\]/g, ".$1");

    if (!errors[normalizedField]) {
      errors[normalizedField] = detail.message;
    }
  }

  return errors;
}
