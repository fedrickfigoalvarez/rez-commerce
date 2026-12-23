import { beforeEach, describe, expect, mock, test } from "bun:test";

type GuardMode = "admin" | "unauthenticated" | "forbidden";

let guardMode: GuardMode = "admin";

function guardError(
  code: "UNAUTHENTICATED" | "FORBIDDEN",
  message: string,
): Error {
  const error = new Error(message);
  error.name = "AuthGuardError";
  Object.assign(error, { code });
  return error;
}

mock.module("@/lib/auth/guards", () => ({
  requireRequestAdmin: async () => {
    if (guardMode === "unauthenticated") {
      throw guardError("UNAUTHENTICATED", "Authentication is required.");
    }

    if (guardMode === "forbidden") {
      throw guardError("FORBIDDEN", "Admin access is required.");
    }

    return {
      id: "admin-1",
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    };
  },
}));

const adminCategoriesRoute = await import(
  "@/app/api/v1/admin/categories/route"
);

async function readError(response: Response) {
  return (await response.json()) as {
    success: false;
    error: {
      code: string;
      details?: Array<{ field: string }>;
    };
  };
}

beforeEach(() => {
  guardMode = "admin";
});

describe("admin category routes", () => {
  test("rejects unauthenticated admin category listings", async () => {
    guardMode = "unauthenticated";
    const response = await adminCategoriesRoute.GET(
      new Request("http://localhost/api/v1/admin/categories"),
    );

    expect(response.status).toBe(401);
    expect((await readError(response)).error.code).toBe("UNAUTHENTICATED");
  });

  test("rejects non-admin admin category listings", async () => {
    guardMode = "forbidden";
    const response = await adminCategoriesRoute.GET(
      new Request("http://localhost/api/v1/admin/categories"),
    );

    expect(response.status).toBe(403);
    expect((await readError(response)).error.code).toBe("FORBIDDEN");
  });

  test("rejects invalid pagination query parameters for admins", async () => {
    const response = await adminCategoriesRoute.GET(
      new Request("http://localhost/api/v1/admin/categories?limit=101"),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("query.limit");
  });
});
