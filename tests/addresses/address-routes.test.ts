import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { Address } from "@/generated/prisma/client";

type GuardMode = "customer" | "admin" | "unauthenticated";

let guardMode: GuardMode = "customer";
let currentAddress: Address | null = null;
let updateResult: Address | null = null;
let deleteResult = false;

const calls: Array<{ name: string; args: unknown }> = [];
const createdAt = new Date("2026-12-28T10:00:00.000Z");
const updatedAt = new Date("2026-12-28T11:00:00.000Z");

function makeAddress(overrides: Partial<Address> = {}): Address {
  return {
    id: "address-1",
    userId: "user-1",
    recipientName: "Ayu Lestari",
    phoneNumber: "+62 812-3456-7890",
    addressLine: "Jl. Melati No. 12",
    city: "Bandung",
    province: "Jawa Barat",
    postalCode: "40115",
    notes: null,
    isDefault: true,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

mock.module("server-only", () => ({}));

mock.module("@/lib/auth/auth", () => ({
  auth: {
    api: {
      getSession: async () => {
        if (guardMode === "unauthenticated") {
          return null;
        }

        return {
          user: {
            id: guardMode === "admin" ? "admin-1" : "user-1",
            name: guardMode === "admin" ? "Admin" : "Customer",
            email:
              guardMode === "admin"
                ? "admin@example.com"
                : "customer@example.com",
            role: guardMode === "admin" ? "admin" : "customer",
          },
        };
      },
    },
  },
}));

mock.module("@/lib/addresses/repository", () => ({
  addressRepository: {
    findPageByUser: async (params: unknown) => {
      calls.push({ name: "findPageByUser", args: params });
      return {
        items: currentAddress ? [currentAddress] : [],
        total: currentAddress ? 1 : 0,
      };
    },
    findByIdForUser: async (params: unknown) => {
      calls.push({ name: "findByIdForUser", args: params });
      return currentAddress;
    },
    createForUser: async (data: unknown) => {
      calls.push({ name: "createForUser", args: data });
      return makeAddress({
        ...(data as Partial<Address>),
        id: "address-new",
      });
    },
    updateForUser: async (params: unknown) => {
      calls.push({ name: "updateForUser", args: params });
      return updateResult;
    },
    deleteForUser: async (params: unknown) => {
      calls.push({ name: "deleteForUser", args: params });
      return deleteResult;
    },
  },
}));

const addressesRoute = await import("@/app/api/v1/addresses/route");
const addressRoute = await import("@/app/api/v1/addresses/[id]/route");

function jsonRequest(url: string, method: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validAddressBody = {
  recipientName: "Ayu Lestari",
  phoneNumber: "+62 812-3456-7890",
  addressLine: "Jl. Melati No. 12",
  city: "Bandung",
  province: "Jawa Barat",
  postalCode: "40115",
};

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
  guardMode = "customer";
  currentAddress = makeAddress();
  updateResult = makeAddress({ city: "Jakarta" });
  deleteResult = true;
  calls.length = 0;
});

describe("GET /api/v1/addresses", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";

    const response = await addressesRoute.GET(
      new Request("http://localhost/api/v1/addresses"),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(calls).toHaveLength(0);
  });

  test("returns only the current user's addresses with pagination", async () => {
    const response = await addressesRoute.GET(
      new Request("http://localhost/api/v1/addresses?page=2&limit=10"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: [{ id: "address-1", isDefault: true }],
      meta: {
        pagination: {
          page: 2,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      },
    });
    expect(calls).toEqual([
      {
        name: "findPageByUser",
        args: { userId: "user-1", skip: 10, take: 10 },
      },
    ]);
  });

  test("allows admins to read their own addresses", async () => {
    guardMode = "admin";

    const response = await addressesRoute.GET(
      new Request("http://localhost/api/v1/addresses"),
    );

    expect(response.status).toBe(200);
    expect(calls).toEqual([
      {
        name: "findPageByUser",
        args: { userId: "admin-1", skip: 0, take: 20 },
      },
    ]);
  });

  test("validates pagination query parameters", async () => {
    const response = await addressesRoute.GET(
      new Request("http://localhost/api/v1/addresses?limit=101"),
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(calls).toHaveLength(0);
  });
});

describe("POST /api/v1/addresses", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";

    const response = await addressesRoute.POST(
      jsonRequest("http://localhost/api/v1/addresses", "POST", validAddressBody),
    );

    expect(response.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  test("validates the request body before creating", async () => {
    const response = await addressesRoute.POST(
      jsonRequest("http://localhost/api/v1/addresses", "POST", {
        ...validAddressBody,
        phoneNumber: "abc",
      }),
    );

    expect(response.status).toBe(400);
    const body = await readError(response);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("body.phoneNumber");
    expect(calls).toHaveLength(0);
  });

  test("creates an address for the authenticated user", async () => {
    const response = await addressesRoute.POST(
      jsonRequest("http://localhost/api/v1/addresses", "POST", validAddressBody),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      success: true,
      data: { id: "address-new", recipientName: "Ayu Lestari" },
    });
    expect(calls).toEqual([
      {
        name: "createForUser",
        args: {
          userId: "user-1",
          ...validAddressBody,
          notes: null,
          isDefault: false,
        },
      },
    ]);
  });
});

describe("PATCH /api/v1/addresses/:id", () => {
  test("returns not found for an address not owned by the current user", async () => {
    currentAddress = null;

    const response = await addressRoute.PATCH(
      jsonRequest(
        "http://localhost/api/v1/addresses/other-address",
        "PATCH",
        { city: "Jakarta" },
      ),
      { params: Promise.resolve({ id: "other-address" }) },
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
    expect(calls).toEqual([
      {
        name: "findByIdForUser",
        args: { userId: "user-1", id: "other-address" },
      },
    ]);
  });

  test("validates partial update bodies", async () => {
    const response = await addressRoute.PATCH(
      jsonRequest("http://localhost/api/v1/addresses/address-1", "PATCH", {}),
      { params: Promise.resolve({ id: "address-1" }) },
    );

    expect(response.status).toBe(400);
    expect((await readError(response)).error.code).toBe("VALIDATION_ERROR");
    expect(calls).toHaveLength(0);
  });

  test("rejects clearing the default address", async () => {
    const response = await addressRoute.PATCH(
      jsonRequest("http://localhost/api/v1/addresses/address-1", "PATCH", {
        isDefault: false,
      }),
      { params: Promise.resolve({ id: "address-1" }) },
    );

    expect(response.status).toBe(409);
    expect((await readError(response)).error.code).toBe("CONFLICT");
    expect(calls).toEqual([
      {
        name: "findByIdForUser",
        args: { userId: "user-1", id: "address-1" },
      },
    ]);
  });

  test("updates an owned address with scoped repository args", async () => {
    currentAddress = makeAddress({ isDefault: false });

    const response = await addressRoute.PATCH(
      jsonRequest("http://localhost/api/v1/addresses/address-1", "PATCH", {
        city: "Jakarta",
        isDefault: true,
      }),
      { params: Promise.resolve({ id: "address-1" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(calls).toEqual([
      {
        name: "findByIdForUser",
        args: { userId: "user-1", id: "address-1" },
      },
      {
        name: "updateForUser",
        args: {
          userId: "user-1",
          id: "address-1",
          data: { city: "Jakarta", isDefault: true },
        },
      },
    ]);
  });
});

describe("DELETE /api/v1/addresses/:id", () => {
  test("requires authentication", async () => {
    guardMode = "unauthenticated";

    const response = await addressRoute.DELETE(
      new Request("http://localhost/api/v1/addresses/address-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "address-1" }) },
    );

    expect(response.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  test("returns not found when the address is missing or not owned", async () => {
    deleteResult = false;

    const response = await addressRoute.DELETE(
      new Request("http://localhost/api/v1/addresses/other-address", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "other-address" }) },
    );

    expect(response.status).toBe(404);
    expect((await readError(response)).error.code).toBe("NOT_FOUND");
    expect(calls).toEqual([
      {
        name: "deleteForUser",
        args: { userId: "user-1", id: "other-address" },
      },
    ]);
  });

  test("deletes an owned address and returns 204", async () => {
    const response = await addressRoute.DELETE(
      new Request("http://localhost/api/v1/addresses/address-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "address-1" }) },
    );

    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("");
    expect(calls).toEqual([
      {
        name: "deleteForUser",
        args: { userId: "user-1", id: "address-1" },
      },
    ]);
  });
});
