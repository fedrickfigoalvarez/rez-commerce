import type { z } from "zod";
import { ApiError, type ApiErrorDetail } from "@/lib/api/errors";

export type InputSource = "body" | "params" | "query";

export function formatFieldPath(
  prefix: string,
  path: readonly PropertyKey[],
): string {
  return path.reduce<string>((result, segment) => {
    if (typeof segment === "number") {
      return `${result}[${segment}]`;
    }

    return `${result}.${String(segment)}`;
  }, prefix);
}

export function validationDetailsFromZod(
  error: z.ZodError,
  source: InputSource,
): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    field: formatFieldPath(source, issue.path),
    message: issue.message,
  }));
}

export function parseInput<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown,
  source: InputSource,
): z.output<TSchema> {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw ApiError.validation(
      validationDetailsFromZod(result.error, source),
    );
  }

  return result.data;
}
