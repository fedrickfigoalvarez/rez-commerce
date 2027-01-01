import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

type JsonObject = Record<string, unknown>;

type OpenApiDocument = {
  paths: Record<string, JsonObject>;
  components: {
    schemas: Record<string, unknown>;
    responses: Record<string, JsonObject>;
    securitySchemes: Record<string, unknown>;
  };
};

const HTTP_METHODS = ["get", "post", "patch", "put", "delete"] as const;

const spec = JSON.parse(
  readFileSync("docs/openapi.json", "utf8"),
) as OpenApiDocument;

function collectSpecOperations(): string[] {
  const operations: string[] = [];

  for (const [path, pathItem] of Object.entries(spec.paths)) {
    for (const method of HTTP_METHODS) {
      if (method in pathItem) {
        operations.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }

  return operations.sort();
}

function routeFileToOperation(filePath: string, methods: string[]): string[] {
  const routePath = `/${filePath
    .replace(/\\/g, "/")
    .replace(/^src\/app\//, "")
    .replace(/\/route\.ts$/, "")
    .replace(/\[([^\]]+)\]/g, "{$1}")}`;

  return methods.map((method) => `${method.toUpperCase()} ${routePath}`);
}

function collectImplementedOperations(): string[] {
  const operations: string[] = [];
  const glob = new Bun.Glob("src/app/api/v1/**/route.ts");

  for (const filePath of glob.scanSync(".")) {
    const source = readFileSync(filePath, "utf8");
    const methods = Array.from(
      source.matchAll(/export\s+async\s+function\s+(GET|POST|PATCH|PUT|DELETE)\b/g),
      (match) => match[1],
    );

    operations.push(...routeFileToOperation(filePath, methods));
  }

  return operations.sort();
}

function collectReferences(value: unknown, references: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectReferences(item, references);
    }

    return references;
  }

  if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      if (key === "$ref" && typeof child === "string") {
        references.push(child);
      } else {
        collectReferences(child, references);
      }
    }
  }

  return references;
}

describe("OpenAPI documentation", () => {
  test("documents every implemented application route and method", () => {
    expect(collectSpecOperations()).toEqual(collectImplementedOperations());
  });

  test("uses unique operation ids and documents access for every operation", () => {
    const operationIds: string[] = [];

    for (const pathItem of Object.values(spec.paths)) {
      for (const method of HTTP_METHODS) {
        const operation = pathItem[method];

        if (!operation || typeof operation !== "object") {
          continue;
        }

        const operationObject = operation as JsonObject;
        expect(typeof operationObject.operationId).toBe("string");
        expect(typeof operationObject.summary).toBe("string");
        expect(typeof operationObject.description).toBe("string");
        expect(typeof operationObject["x-access-level"]).toBe("string");
        expect(Array.isArray(operationObject.security)).toBe(true);
        expect(operationObject.responses).toBeDefined();
        operationIds.push(operationObject.operationId as string);
      }
    }

    expect(new Set(operationIds).size).toBe(operationIds.length);
  });

  test("includes request and success response examples for every operation", () => {
    for (const [path, pathItem] of Object.entries(spec.paths)) {
      for (const method of HTTP_METHODS) {
        const operation = pathItem[method] as JsonObject | undefined;

        if (!operation) {
          continue;
        }

        const label = `${method.toUpperCase()} ${path}`;
        const requestBody = operation.requestBody as JsonObject | undefined;

        if (requestBody) {
          const content = requestBody.content as Record<string, JsonObject>;
          expect(content["application/json"]?.example, `${label} request example`).toBeDefined();
        }

        const responses = operation.responses as Record<string, JsonObject>;
        const successResponse = Object.entries(responses).find(([status]) =>
          status.startsWith("2"),
        )?.[1];

        expect(successResponse, `${label} success response`).toBeDefined();

        if (successResponse && "content" in successResponse) {
          const content = successResponse.content as Record<string, JsonObject>;
          const mediaType = content["application/json"];
          const hasExample =
            mediaType?.example !== undefined || mediaType?.examples !== undefined;

          expect(hasExample, `${label} success example`).toBe(true);
        }
      }
    }
  });

  test("keeps all component references resolvable", () => {
    const references = collectReferences(spec);

    for (const reference of references) {
      expect(reference.startsWith("#/components/")).toBe(true);
      const segments = reference.replace(/^#\//, "").split("/");
      let current: unknown = spec;

      for (const segment of segments) {
        expect(typeof current).toBe("object");
        current = (current as JsonObject)[segment];
      }

      expect(current, `unresolved reference ${reference}`).toBeDefined();
    }
  });

  test("documents all application error codes", () => {
    const errorSchema = spec.components.schemas.ErrorResponse as JsonObject;
    const error = (errorSchema.properties as JsonObject).error as JsonObject;
    const code = (error.properties as JsonObject).code as { enum: string[] };

    expect(code.enum).toEqual([
      "VALIDATION_ERROR",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "NOT_FOUND",
      "METHOD_NOT_ALLOWED",
      "CONFLICT",
      "INVALID_STATUS_TRANSITION",
      "PAYLOAD_TOO_LARGE",
      "UNSUPPORTED_MEDIA_TYPE",
      "RATE_LIMITED",
      "INTERNAL_ERROR",
      "SERVICE_UNAVAILABLE",
    ]);
  });
});
