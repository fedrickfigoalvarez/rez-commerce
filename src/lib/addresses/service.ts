import { Prisma, type Address } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
  type PaginationQuery,
} from "@/lib/api/schemas";
import {
  addressRepository,
  type AddressRepository,
  type AddressUpdateData,
} from "@/lib/addresses/repository";
import { canClearDefault } from "@/lib/addresses/rules";
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from "@/lib/addresses/schemas";

export type AddressDto = {
  id: string;
  recipientName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AddressList = {
  items: AddressDto[];
  pagination: PaginationMeta;
};

function toAddressDto(address: Address): AddressDto {
  return {
    id: address.id,
    recipientName: address.recipientName,
    phoneNumber: address.phoneNumber,
    addressLine: address.addressLine,
    city: address.city,
    province: address.province,
    postalCode: address.postalCode,
    notes: address.notes,
    isDefault: address.isDefault,
    createdAt: address.createdAt.toISOString(),
    updatedAt: address.updatedAt.toISOString(),
  };
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function mapAddressWriteError(error: unknown): ApiError {
  if (isPrismaErrorCode(error, "P2002")) {
    return ApiError.conflict("Only one default address is allowed per customer.");
  }

  if (isPrismaErrorCode(error, "P2025")) {
    return ApiError.notFound("Address not found.");
  }

  throw error;
}

export async function listAddresses(
  userId: string,
  query: PaginationQuery,
  repository: AddressRepository = addressRepository,
): Promise<AddressList> {
  const { items, total } = await repository.findPageByUser({
    userId,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: items.map(toAddressDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function createAddress(
  userId: string,
  input: CreateAddressInput,
  repository: AddressRepository = addressRepository,
): Promise<AddressDto> {
  try {
    const address = await repository.createForUser({
      userId,
      recipientName: input.recipientName,
      phoneNumber: input.phoneNumber,
      addressLine: input.addressLine,
      city: input.city,
      province: input.province,
      postalCode: input.postalCode,
      notes: input.notes ?? null,
      isDefault: input.isDefault ?? false,
    });

    return toAddressDto(address);
  } catch (error) {
    throw mapAddressWriteError(error);
  }
}

export async function updateAddress(
  userId: string,
  id: string,
  input: UpdateAddressInput,
  repository: AddressRepository = addressRepository,
): Promise<AddressDto> {
  const existing = await repository.findByIdForUser({ userId, id });

  if (!existing) {
    throw ApiError.notFound("Address not found.");
  }

  if (
    !canClearDefault({
      existingIsDefault: existing.isDefault,
      requestedDefault: input.isDefault,
    })
  ) {
    throw ApiError.conflict(
      "Set another address as default before removing this default.",
    );
  }

  const data: AddressUpdateData = {};

  if (input.recipientName !== undefined) {
    data.recipientName = input.recipientName;
  }

  if (input.phoneNumber !== undefined) {
    data.phoneNumber = input.phoneNumber;
  }

  if (input.addressLine !== undefined) {
    data.addressLine = input.addressLine;
  }

  if (input.city !== undefined) {
    data.city = input.city;
  }

  if (input.province !== undefined) {
    data.province = input.province;
  }

  if (input.postalCode !== undefined) {
    data.postalCode = input.postalCode;
  }

  if (input.notes !== undefined) {
    data.notes = input.notes;
  }

  if (input.isDefault !== undefined) {
    data.isDefault = input.isDefault;
  }

  try {
    const address = await repository.updateForUser({ userId, id, data });

    if (!address) {
      throw ApiError.notFound("Address not found.");
    }

    return toAddressDto(address);
  } catch (error) {
    throw mapAddressWriteError(error);
  }
}

export async function deleteAddress(
  userId: string,
  id: string,
  repository: AddressRepository = addressRepository,
): Promise<void> {
  try {
    const deleted = await repository.deleteForUser({ userId, id });

    if (!deleted) {
      throw ApiError.notFound("Address not found.");
    }
  } catch (error) {
    throw mapAddressWriteError(error);
  }
}
