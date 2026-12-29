import { describe, expect, mock, test } from "bun:test";
import { Prisma, type Address } from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  AddressCreateData,
  AddressRepository,
  AddressUpdateData,
} from "@/lib/addresses/repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const {
  createAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
} = await import("@/lib/addresses/service");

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

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("Prisma error", {
    code,
    clientVersion: "test",
  });
}

function createRepository(
  overrides: Partial<AddressRepository> = {},
): AddressRepository {
  return {
    findPageByUser: async () => ({ items: [], total: 0 }),
    findByIdForUser: async () => null,
    createForUser: async (data) => makeAddress(data),
    updateForUser: async () => makeAddress(),
    deleteForUser: async () => false,
    ...overrides,
  };
}

async function expectApiError(
  promise: Promise<unknown>,
  expected: { code: ApiErrorCode; status: ApiErrorStatus; message: string },
): Promise<void> {
  let caught: unknown;

  try {
    await promise;
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(ApiError);
  const apiError = caught as ApiError;
  expect(apiError.code).toBe(expected.code);
  expect(apiError.status).toBe(expected.status);
  expect(apiError.message).toBe(expected.message);
}

describe("listAddresses", () => {
  test("queries only the current user and returns pagination metadata", async () => {
    const findPageByUser = mock(async () => ({
      items: [makeAddress()],
      total: 21,
    }));
    const repository = createRepository({ findPageByUser });

    const result = await listAddresses(
      "user-1",
      { page: 2, limit: 20 },
      repository,
    );

    expect(findPageByUser).toHaveBeenCalledWith({
      userId: "user-1",
      skip: 20,
      take: 20,
    });
    expect(result.pagination).toEqual({
      page: 2,
      limit: 20,
      total: 21,
      totalPages: 2,
    });
    expect(result.items[0]).toEqual({
      id: "address-1",
      recipientName: "Ayu Lestari",
      phoneNumber: "+62 812-3456-7890",
      addressLine: "Jl. Melati No. 12",
      city: "Bandung",
      province: "Jawa Barat",
      postalCode: "40115",
      notes: null,
      isDefault: true,
      createdAt: "2026-12-28T10:00:00.000Z",
      updatedAt: "2026-12-28T11:00:00.000Z",
    });
  });
});

describe("createAddress", () => {
  test("scopes creation to the authenticated user and defaults notes/isDefault", async () => {
    const createForUser = mock(async (data: AddressCreateData) =>
      makeAddress(data),
    );
    const repository = createRepository({ createForUser });

    const address = await createAddress(
      "user-1",
      {
        recipientName: "Ayu Lestari",
        phoneNumber: "+62 812-3456-7890",
        addressLine: "Jl. Melati No. 12",
        city: "Bandung",
        province: "Jawa Barat",
        postalCode: "40115",
      },
      repository,
    );

    expect(createForUser).toHaveBeenCalledWith({
      userId: "user-1",
      recipientName: "Ayu Lestari",
      phoneNumber: "+62 812-3456-7890",
      addressLine: "Jl. Melati No. 12",
      city: "Bandung",
      province: "Jawa Barat",
      postalCode: "40115",
      notes: null,
      isDefault: false,
    });
    expect(address.id).toBe("address-1");
  });

  test("maps a unique default conflict to a safe conflict response", async () => {
    const repository = createRepository({
      createForUser: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      createAddress(
        "user-1",
        {
          recipientName: "Ayu Lestari",
          phoneNumber: "+62 812-3456-7890",
          addressLine: "Jl. Melati No. 12",
          city: "Bandung",
          province: "Jawa Barat",
          postalCode: "40115",
        },
        repository,
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "Only one default address is allowed per customer.",
      },
    );
  });
});

describe("updateAddress", () => {
  test("returns not found when the address is missing or owned by another user", async () => {
    const findByIdForUser = mock(async () => null);
    const updateForUser = mock(async () => makeAddress());
    const repository = createRepository({ findByIdForUser, updateForUser });

    await expectApiError(
      updateAddress("user-1", "other-address", { city: "Jakarta" }, repository),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Address not found.",
      },
    );

    expect(findByIdForUser).toHaveBeenCalledWith({
      userId: "user-1",
      id: "other-address",
    });
    expect(updateForUser).not.toHaveBeenCalled();
  });

  test("rejects unsetting the current default address", async () => {
    const updateForUser = mock(async () => makeAddress());
    const repository = createRepository({
      findByIdForUser: async () => makeAddress({ isDefault: true }),
      updateForUser,
    });

    await expectApiError(
      updateAddress("user-1", "address-1", { isDefault: false }, repository),
      {
        code: "CONFLICT",
        status: 409,
        message:
          "Set another address as default before removing this default.",
      },
    );
    expect(updateForUser).not.toHaveBeenCalled();
  });

  test("passes only provided fields and the owning user to the repository", async () => {
    const updateForUser = mock(
      async (params: { userId: string; id: string; data: AddressUpdateData }) => {
        void params;
        return makeAddress({ city: "Jakarta", notes: "Leave at lobby" });
      },
    );
    const repository = createRepository({
      findByIdForUser: async () => makeAddress({ isDefault: false }),
      updateForUser,
    });

    const address = await updateAddress(
      "user-1",
      "address-1",
      { city: "Jakarta", notes: "Leave at lobby", isDefault: true },
      repository,
    );

    expect(updateForUser).toHaveBeenCalledWith({
      userId: "user-1",
      id: "address-1",
      data: { city: "Jakarta", notes: "Leave at lobby", isDefault: true },
    });
    expect(address.city).toBe("Jakarta");
  });

  test("maps a missing row during update to not found", async () => {
    const repository = createRepository({
      findByIdForUser: async () => makeAddress(),
      updateForUser: async () => null,
    });

    await expectApiError(
      updateAddress("user-1", "address-1", { city: "Jakarta" }, repository),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Address not found.",
      },
    );
  });
});

describe("deleteAddress", () => {
  test("scopes deletion to the authenticated user and returns not found when not owned", async () => {
    const deleteForUser = mock(async () => false);
    const repository = createRepository({ deleteForUser });

    await expectApiError(
      deleteAddress("user-1", "other-address", repository),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Address not found.",
      },
    );

    expect(deleteForUser).toHaveBeenCalledWith({
      userId: "user-1",
      id: "other-address",
    });
  });

  test("completes when the owned address is deleted", async () => {
    const deleteForUser = mock(async () => true);
    const repository = createRepository({ deleteForUser });

    await expect(
      deleteAddress("user-1", "address-1", repository),
    ).resolves.toBeUndefined();
    expect(deleteForUser).toHaveBeenCalledWith({
      userId: "user-1",
      id: "address-1",
    });
  });
});
