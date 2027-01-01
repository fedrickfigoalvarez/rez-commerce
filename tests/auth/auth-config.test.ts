import { beforeEach, describe, expect, mock, test } from "bun:test";

const adapterCalls: unknown[][] = [];

mock.module("@/lib/db/prisma", () => ({
  prisma: { marker: "prisma-client" },
}));

mock.module("better-auth/adapters/prisma", () => ({
  prismaAdapter: (...args: unknown[]) => {
    adapterCalls.push(args);
    return { adapter: "prisma" };
  },
}));

const { createAuthConfig } = await import("@/lib/auth/config");

function makeEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    BETTER_AUTH_SECRET: "test-auth-secret",
    BETTER_AUTH_URL: "http://localhost:3000",
    ...overrides,
  };
}

beforeEach(() => {
  adapterCalls.length = 0;
});

describe("createAuthConfig", () => {
  test("uses the Prisma PostgreSQL adapter with the configured credentials", () => {
    const config = createAuthConfig(makeEnv());

    expect(config).toMatchObject({
      secret: "test-auth-secret",
      baseURL: "http://localhost:3000",
      database: { adapter: "prisma" },
    });
    expect(adapterCalls).toEqual([
      [{ marker: "prisma-client" }, { provider: "postgresql" }],
    ]);
  });

  test("enables email/password authentication", () => {
    const config = createAuthConfig(makeEnv());

    expect(config.emailAndPassword).toEqual({ enabled: true });
  });

  test("keeps the role server-controlled with customer as the default", () => {
    const config = createAuthConfig(makeEnv());

    expect(config.user.additionalFields.role).toEqual({
      type: ["customer", "admin"],
      required: true,
      defaultValue: "customer",
      input: false,
    });
  });

  test("rejects missing authentication configuration", () => {
    expect(() =>
      createAuthConfig(makeEnv({ BETTER_AUTH_SECRET: undefined })),
    ).toThrow("BETTER_AUTH_SECRET is not set.");
    expect(() =>
      createAuthConfig(makeEnv({ BETTER_AUTH_URL: undefined })),
    ).toThrow("BETTER_AUTH_URL is not set.");
  });
});
