import type { Address } from "@/generated/prisma/client";
import {
  resolveNewAddressDefault,
  shouldPromoteDefaultAfterDelete,
} from "@/lib/addresses/rules";
import { prisma } from "@/lib/db/prisma";

export type AddressPageParams = {
  userId: string;
  skip: number;
  take: number;
};

export type AddressCreateData = {
  userId: string;
  recipientName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string | null;
  isDefault: boolean;
};

export type AddressUpdateData = Partial<{
  recipientName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string | null;
  isDefault: boolean;
}>;

export type AddressRepository = {
  findPageByUser(
    params: AddressPageParams,
  ): Promise<{ items: Address[]; total: number }>;
  findByIdForUser(params: { userId: string; id: string }): Promise<Address | null>;
  createForUser(data: AddressCreateData): Promise<Address>;
  updateForUser(params: {
    userId: string;
    id: string;
    data: AddressUpdateData;
  }): Promise<Address | null>;
  deleteForUser(params: { userId: string; id: string }): Promise<boolean>;
};

export const addressRepository: AddressRepository = {
  async findPageByUser({ userId, skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.address.findMany({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.address.count({ where: { userId } }),
    ]);

    return { items, total };
  },

  findByIdForUser({ userId, id }) {
    return prisma.address.findFirst({
      where: { id, userId },
    });
  },

  createForUser(data) {
    return prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({
        where: { userId: data.userId },
      });
      const isDefault = resolveNewAddressDefault({
        hasExistingAddress: existingCount > 0,
        requestedDefault: data.isDefault,
      });

      if (isDefault) {
        await tx.address.updateMany({
          where: { userId: data.userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          ...data,
          isDefault,
        },
      });
    });
  },

  updateForUser({ userId, id, data }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.address.findFirst({
        where: { id, userId },
        select: { id: true },
      });

      if (!existing) {
        return null;
      }

      if (data.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id },
        data,
      });
    });
  },

  deleteForUser({ userId, id }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.address.findFirst({
        where: { id, userId },
        select: { id: true, isDefault: true },
      });

      if (!existing) {
        return false;
      }

      await tx.address.delete({ where: { id } });

      const remainingCount = await tx.address.count({
        where: { userId },
      });

      if (
        shouldPromoteDefaultAfterDelete({
          deletedWasDefault: existing.isDefault,
          remainingCount,
        })
      ) {
        const replacement = await tx.address.findFirst({
          where: { userId },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true },
        });

        if (replacement) {
          await tx.address.update({
            where: { id: replacement.id },
            data: { isDefault: true },
          });
        }
      }

      return true;
    });
  },
};
