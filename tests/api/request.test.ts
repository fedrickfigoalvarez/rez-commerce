import { describe, expect, test } from "bun:test";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/api/request";

function jsonRequest(body: string, contentType: string) {
  return new Request("http://localhost/api/v1/categories", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

describe("readJsonBody", () => {
  test("parses a JSON body with a charset parameter", async () => {
    const body = await readJsonBody(
      jsonRequest('{"name":"Shirts"}', "application/json; charset=utf-8"),
    );

    expect(body).toEqual({ name: "Shirts" });
  });

  test("rejects a missing or non-JSON content type with 415", async () => {
    for (const contentType of ["text/plain", "multipart/form-data"]) {
      let caught: unknown;

      try {
        await readJsonBody(jsonRequest('{"name":"Shirts"}', contentType));
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ApiError);
      expect((caught as ApiError).code).toBe("UNSUPPORTED_MEDIA_TYPE");
      expect((caught as ApiError).status).toBe(415);
    }
  });

  test("rejects malformed JSON as a validation error", async () => {
    let caught: unknown;

    try {
      await readJsonBody(jsonRequest("{invalid", "application/json"));
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).code).toBe("VALIDATION_ERROR");
    expect((caught as ApiError).status).toBe(400);
    expect((caught as ApiError).details).toEqual([
      { field: "body", message: "Request body must be valid JSON." },
    ]);
  });
});
