import { describe, expect, test } from "bun:test";
import { Prisma } from "@/generated/prisma/client";
import {
  ApiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "@/lib/api/errors";
import type {
  VariantRepository,
  VariantWithBasePrice,
} from "@/lib/variants/repository";
import {
  archiveVariant,
  createVariant,
  updateVariant,
} from "@/lib/variants/service";

const createdAt = new Date("2026-12-21T10:00:00.000Z");
const updatedAt = new Date("2026-12-21T11:00:00.000Z");

function makeVariant(
  overrides: Partial<VariantWithBasePrice> = {},
): VariantWithBasePrice {
  return {
    id: "variant-1",
    productId: "product-1",
    sku: "LINEN-M-SAND",
    size: "M",
    colorName: "Sand",
    colorCode: "#D8C3A5",
    priceAdjustment: 10000,
    stockQuantity: 12,
    isActive: true,
    createdAt,
    updatedAt,
    product: { basePrice: 249000 },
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
  overrides: Partial<VariantRepository> = {},
): VariantRepository {
  return {
    findProductBasePrice: async () => 249000,
    findById: async () => null,
    create: async (data) =>
      makeVariant({
        ...data,
        priceAdjustment: data.priceAdjustment,
        stockQuantity: data.stockQuantity,
        isActive: data.isActive,
      }),
    update: async (_id, data) => makeVariant(data),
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

describe("createVariant", () => {
  test("stores null color code and returns the derived final price", async () => {
    let received: unknown;
    const repository = createRepository({
      create: async (data) => {
        received = data;
        return makeVariant({
          ...data,
          colorCode: null,
        });
      },
    });

    const variant = await createVariant(
      "product-1",
      {
        sku: "LINEN-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: null,
        priceAdjustment: 10000,
        stockQuantity: 12,
        isActive: true,
      },
      repository,
    );

    expect(received).toEqual({
      productId: "product-1",
      sku: "LINEN-M-SAND",
      size: "M",
      colorName: "Sand",
      colorCode: null,
      priceAdjustment: 10000,
      stockQuantity: 12,
      isActive: true,
    });
    expect(variant.finalPrice).toBe(259000);
  });

  test("requires an existing product", async () => {
    await expectApiError(
      createVariant(
        "missing",
        {
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
          priceAdjustment: 0,
          stockQuantity: 0,
          isActive: true,
        },
        createRepository({ findProductBasePrice: async () => null }),
      ),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Product not found.",
      },
    );
  });

  test("maps duplicate SKU errors to a safe conflict response", async () => {
    const repository = createRepository({
      create: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      createVariant(
        "product-1",
        {
          sku: "LINEN-M-SAND",
          size: "M",
          colorName: "Sand",
          priceAdjustment: 0,
          stockQuantity: 0,
          isActive: true,
        },
        repository,
      ),
      {
        code: "CONFLICT",
        status: 409,
        message: "A variant with this SKU already exists.",
      },
    );
  });
});

describe("updateVariant", () => {
  test("updates provided fields and returns the derived final price", async () => {
    let receivedData: unknown;
    const repository = createRepository({
      findById: async () => makeVariant(),
      update: async (_id, data) => {
        receivedData = data;
        return makeVariant(data);
      },
    });

    const variant = await updateVariant(
      "variant-1",
      { stockQuantity: 4, colorCode: null, isActive: false },
      repository,
    );

    expect(receivedData).toEqual({
      stockQuantity: 4,
      colorCode: null,
      isActive: false,
    });
    expect(variant.stockQuantity).toBe(4);
    expect(variant.colorCode).toBeNull();
    expect(variant.isActive).toBe(false);
  });

  test("returns not found for a missing variant", async () => {
    await expectApiError(
      updateVariant("missing", { stockQuantity: 1 }, createRepository()),
      {
        code: "NOT_FOUND",
        status: 404,
        message: "Variant not found.",
      },
    );
  });

  test("maps duplicate SKU errors to a conflict response", async () => {
    const repository = createRepository({
      findById: async () => makeVariant(),
      update: async () => {
        throw prismaError("P2002");
      },
    });

    await expectApiError(
      updateVariant("variant-1", { sku: "TAKEN" }, repository),
      {
        code: "CONFLICT",
        status: 409,
        message: "A variant with this SKU already exists.",
      },
    );
  });
});

describe("archiveVariant", () => {
  test("deactivates the variant", async () => {
    let receivedData: unknown;
    const repository = createRepository({
      findById: async () => makeVariant(),
      update: async (_id, data) => {
        receivedData = data;
        return makeVariant(data);
      },
    });

    await archiveVariant("variant-1", repository);

    expect(receivedData).toEqual({ isActive: false });
  });

  test("returns not found for a missing variant", async () => {
    await expectApiError(archiveVariant("missing", createRepository()), {
      code: "NOT_FOUND",
      status: 404,
      message: "Variant not found.",
    });
  });
});
