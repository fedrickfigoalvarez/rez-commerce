import { beforeEach, describe, expect, mock, test } from "bun:test";

type SessionUser = {
  id: string;
  name: string;
  email: string;
  role?: unknown;
};

type Session = {
  user: SessionUser;
} | null;

class RedirectSignal extends Error {
  readonly url: string;

  constructor(url: string) {
    super(`Redirected to ${url}`);
    this.name = "RedirectSignal";
    this.url = url;
  }
}

let serverSession: Session = null;
let requestSession: Session = null;
const sessionCalls: string[] = [];

mock.module("next/headers", () => ({
  headers: async () => new Headers({ cookie: "server-session" }),
}));

mock.module("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new RedirectSignal(url);
  },
}));

mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async ({ headers }: { headers: Headers }) => {
        const cookie = headers.get("cookie") ?? "";
        sessionCalls.push(cookie);

        if (cookie === "server-session") {
          return serverSession;
        }

        if (cookie === "request-session") {
          return requestSession;
        }

        return null;
      },
    },
  },
}));

const {
  AuthGuardError,
  getAuthenticatedUser,
  requireAdmin,
  requireRequestAdmin,
  requireRequestUser,
  requireUser,
} = await import("@/lib/auth/guards");

function makeUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "user-1",
    name: "Ayu Lestari",
    email: "ayu@example.com",
    role: "customer",
    ...overrides,
  };
}

function requestWithSession(): Request {
  return new Request("http://localhost/api/v1/cart", {
    headers: { cookie: "request-session" },
  });
}

async function captureRedirect(
  action: () => Promise<unknown>,
): Promise<string> {
  let caught: unknown;

  try {
    await action();
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(RedirectSignal);
  return (caught as RedirectSignal).url;
}

beforeEach(() => {
  serverSession = null;
  requestSession = null;
  sessionCalls.length = 0;
});

describe("getAuthenticatedUser", () => {
  test("returns null when there is no server session", async () => {
    expect(await getAuthenticatedUser()).toBeNull();
    expect(sessionCalls).toEqual(["server-session"]);
  });

  test("maps a valid admin session", async () => {
    serverSession = { user: makeUser({ id: "admin-1", role: "admin" }) };

    expect(await getAuthenticatedUser()).toEqual({
      id: "admin-1",
      name: "Ayu Lestari",
      email: "ayu@example.com",
      role: "admin",
    });
  });

  test("falls back to customer for missing or unknown roles", async () => {
    serverSession = { user: makeUser({ role: undefined }) };
    expect((await getAuthenticatedUser())?.role).toBe("customer");

    serverSession = { user: makeUser({ role: "owner" }) };
    expect((await getAuthenticatedUser())?.role).toBe("customer");
  });
});

describe("page guards", () => {
  test("requireUser returns the signed-in user", async () => {
    serverSession = { user: makeUser() };

    expect(await requireUser()).toMatchObject({ id: "user-1", role: "customer" });
  });

  test("requireUser redirects guests to sign-in", async () => {
    expect(await captureRedirect(() => requireUser())).toBe("/sign-in");
  });

  test("requireAdmin allows admins and redirects customers and guests", async () => {
    serverSession = { user: makeUser({ id: "admin-1", role: "admin" }) };
    expect(await requireAdmin()).toMatchObject({ id: "admin-1", role: "admin" });

    serverSession = { user: makeUser({ role: "customer" }) };
    expect(await captureRedirect(() => requireAdmin())).toBe("/");

    serverSession = null;
    expect(await captureRedirect(() => requireAdmin())).toBe("/sign-in");
  });
});

describe("request guards", () => {
  test("requireRequestUser forwards request headers to Better Auth", async () => {
    requestSession = { user: makeUser() };

    const user = await requireRequestUser(requestWithSession());

    expect(sessionCalls).toEqual(["request-session"]);
    expect(user).toEqual({
      id: "user-1",
      name: "Ayu Lestari",
      email: "ayu@example.com",
      role: "customer",
    });
  });

  test("requireRequestUser throws UNAUTHENTICATED without a session", async () => {
    let caught: unknown;

    try {
      await requireRequestUser(requestWithSession());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AuthGuardError);
    expect(caught).toMatchObject({
      name: "AuthGuardError",
      code: "UNAUTHENTICATED",
      message: "Authentication is required.",
    });
  });

  test("requireRequestAdmin allows admins", async () => {
    requestSession = { user: makeUser({ id: "admin-1", role: "admin" }) };

    expect(await requireRequestAdmin(requestWithSession())).toMatchObject({
      id: "admin-1",
      role: "admin",
    });
  });

  test("requireRequestAdmin rejects customers with FORBIDDEN", async () => {
    requestSession = { user: makeUser({ role: "customer" }) };

    let caught: unknown;

    try {
      await requireRequestAdmin(requestWithSession());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AuthGuardError);
    expect(caught).toMatchObject({
      name: "AuthGuardError",
      code: "FORBIDDEN",
      message: "Admin access is required.",
    });
  });

  test("requireRequestAdmin propagates unauthenticated guests", async () => {
    let caught: unknown;

    try {
      await requireRequestAdmin(requestWithSession());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AuthGuardError);
    expect(caught).toMatchObject({
      code: "UNAUTHENTICATED",
      message: "Authentication is required.",
    });
  });
});
