import { afterEach, describe, expect, test } from "bun:test";
import { ApiClientError, apiCollectionRequest } from "@/lib/api/client";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("apiCollectionRequest", () => {
  test("wraps network failures as an ApiClientError", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;

    await expect(
      apiCollectionRequest("http://localhost:3000/api/v1/products"),
    ).rejects.toBeInstanceOf(ApiClientError);
  });

  test("rethrows Next.js prerender interruptions from fetch", async () => {
    const prerenderError = Object.assign(
      new Error("During prerendering, fetch() rejects when the prerender completes."),
      { digest: "HANGING_PROMISE_REJECTION" },
    );
    globalThis.fetch = (async () => {
      throw prerenderError;
    }) as unknown as typeof fetch;

    await expect(
      apiCollectionRequest("http://localhost:3000/api/v1/products"),
    ).rejects.toBe(prerenderError);
  });
});
