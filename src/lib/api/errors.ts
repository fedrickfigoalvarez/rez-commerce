export const API_ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  INVALID_STATUS_TRANSITION: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;
export type ApiErrorStatus = (typeof API_ERROR_STATUS)[ApiErrorCode];

export type ApiErrorDetail = {
  field?: string;
  message: string;
};

export type ApiErrorOptions = {
  details?: ApiErrorDetail[];
};

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: ApiErrorStatus;
  readonly details?: ApiErrorDetail[];

  constructor(code: ApiErrorCode, message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = API_ERROR_STATUS[code];
    this.details = options.details;
  }

  static validation(details: ApiErrorDetail[]): ApiError {
    return new ApiError("VALIDATION_ERROR", "The request is invalid.", {
      details,
    });
  }

  static unauthenticated(message = "Authentication is required."): ApiError {
    return new ApiError("UNAUTHENTICATED", message);
  }

  static forbidden(message = "You do not have permission to perform this action."): ApiError {
    return new ApiError("FORBIDDEN", message);
  }

  static notFound(message = "Resource not found."): ApiError {
    return new ApiError("NOT_FOUND", message);
  }

  static conflict(message: string): ApiError {
    return new ApiError("CONFLICT", message);
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (isAuthGuardError(error)) {
    return new ApiError(error.code, error.message);
  }

  return new ApiError("INTERNAL_ERROR", "Something went wrong. Please try again.");
}

type AuthGuardErrorLike = {
  name: "AuthGuardError";
  code: "UNAUTHENTICATED" | "FORBIDDEN";
  message: string;
};

function isAuthGuardError(error: unknown): error is AuthGuardErrorLike {
  if (!(error instanceof Error) || error.name !== "AuthGuardError") {
    return false;
  }

  const code = (error as { code?: unknown }).code;

  return code === "UNAUTHENTICATED" || code === "FORBIDDEN";
}
