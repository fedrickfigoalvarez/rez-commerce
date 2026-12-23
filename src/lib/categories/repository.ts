import type { Category } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type CategoryPageParams = {
  skip: number;
  take: number;
};

export type CategoryCreateData = {
  name: string;
  slug: string;
  description: string | null;
};

export type CategoryUpdateData = Partial<{
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}>;

export type CategoryRepository = {
  findActivePage(
    params: CategoryPageParams,
  ): Promise<{ items: Category[]; total: number }>;
  findAdminPage(
    params: CategoryPageParams,
  ): Promise<{ items: Category[]; total: number }>;
  findById(id: string): Promise<Category | null>;
  create(data: CategoryCreateData): Promise<Category>;
  update(id: string, data: CategoryUpdateData): Promise<Category>;
};

export const categoryRepository: CategoryRepository = {
  async findActivePage({ skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        skip,
        take,
      }),
      prisma.category.count({ where: { isActive: true } }),
    ]);

    return { items, total };
  },

  async findAdminPage({ skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.category.findMany({
        orderBy: { name: "asc" },
        skip,
        take,
      }),
      prisma.category.count(),
    ]);

    return { items, total };
  },

  findById(id) {
    return prisma.category.findUnique({ where: { id } });
  },

  create(data) {
    return prisma.category.create({ data });
  },

  update(id, data) {
    return prisma.category.update({ where: { id }, data });
  },
};
