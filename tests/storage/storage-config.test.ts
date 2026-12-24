import { describe, expect, test } from "bun:test";
import { getStorageConfig } from "@/lib/storage/config";

const validEnvironment = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SECRET_KEY: "test-secret-key",
  SUPABASE_STORAGE_BUCKET: "product-images",
};

describe("getStorageConfig", () => {
  test("returns trimmed storage configuration", () => {
    const config = getStorageConfig({
      ...validEnvironment,
      SUPABASE_URL: " https://example.supabase.co ",
      SUPABASE_SECRET_KEY: " test-secret-key ",
      SUPABASE_STORAGE_BUCKET: " product-images ",
    });

    expect(config).toEqual({
      url: "https://example.supabase.co",
      secretKey: "test-secret-key",
      bucket: "product-images",
    });
  });

  for (const name of [
    "SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_STORAGE_BUCKET",
  ] as const) {
    test(`rejects a missing ${name}`, () => {
      const environment = { ...validEnvironment, [name]: "" };

      expect(() => getStorageConfig(environment)).toThrow(
        `${name} is not set.`,
      );
    });
  }

  test("rejects an invalid Supabase URL", () => {
    expect(() =>
      getStorageConfig({
        ...validEnvironment,
        SUPABASE_URL: "not-a-url",
      }),
    ).toThrow("SUPABASE_URL must be a valid URL.");
  });

  test("rejects a non-http Supabase URL", () => {
    expect(() =>
      getStorageConfig({
        ...validEnvironment,
        SUPABASE_URL: "ftp://example.supabase.co",
      }),
    ).toThrow("SUPABASE_URL must use http or https.");
  });
});
