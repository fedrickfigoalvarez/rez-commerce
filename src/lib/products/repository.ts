import {
  Prisma,
  type Product,
  type ProductImage,
  type ProductStatus,
  type ProductVariant,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export type ProductSortField = "createdAt" | "basePrice" | "name";
export type SortOrder = "asc" | "desc";

export type ProductWithCategory = Product & {
  category: {
    id: string;
    name: string;
    slug: string;
  };
};

export type ProductWithSummary = ProductWithCategory & {
  images: ProductImage[];
};

export type ProductWithDetails = ProductWithSummary & {
  variants: ProductVariant[];
};

export type ProductPageParams = {
  skip: number;
  take: number;
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  color?: string;
  sortBy: ProductSortField;
  order: SortOrder;
};

export type AdminProductPageParams = {
  skip: number;
  take: number;
  q?: string;
  category?: string;
  status?: ProductStatus;
  sortBy: ProductSortField;
  order: SortOrder;
};

export type ProductCreateData = {
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: number;
  status: ProductStatus;
};

export type ProductUpdateData = Partial<{
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: number;
  status: ProductStatus;
}>;

export type ProductRepository = {
  findPublicPage(
    params: ProductPageParams,
  ): Promise<{ items: ProductWithSummary[]; total: number }>;
  findAdminPage(
    params: AdminProductPageParams,
  ): Promise<{ items: ProductWithSummary[]; total: number }>;
  findPublicByIdentifier(identifier: string): Promise<ProductWithDetails | null>;
  findById(id: string): Promise<ProductWithDetails | null>;
  categoryExists(id: string): Promise<boolean>;
  create(data: ProductCreateData): Promise<ProductWithDetails>;
  update(id: string, data: ProductUpdateData): Promise<ProductWithDetails>;
};

const categorySummarySelect = {
  id: true,
  name: true,
  slug: true,
} as const;

const variantOrderBy: Prisma.ProductVariantOrderByWithRelationInput[] = [
  { createdAt: "asc" },
  { id: "asc" },
];

const imageOrderBy: Prisma.ProductImageOrderByWithRelationInput[] = [
  { sortOrder: "asc" },
  { createdAt: "asc" },
  { id: "asc" },
];

const primaryImageOrderBy: Prisma.ProductImageOrderByWithRelationInput[] = [
  { isPrimary: "desc" },
  ...imageOrderBy,
];

const productSummaryInclude = {
  category: { select: categorySummarySelect },
  images: {
    orderBy: primaryImageOrderBy,
    take: 1,
  },
} satisfies Prisma.ProductInclude;

const productDetailInclude = {
  category: { select: categorySummarySelect },
  variants: { orderBy: variantOrderBy },
  images: { orderBy: imageOrderBy },
} satisfies Prisma.ProductInclude;

const publicProductDetailInclude = {
  category: { select: categorySummarySelect },
  variants: {
    where: { isActive: true },
    orderBy: variantOrderBy,
  },
  images: { orderBy: imageOrderBy },
} satisfies Prisma.ProductInclude;

function buildPublicWhere(params: ProductPageParams): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { status: "active" };

  if (params.q) {
    where.name = { contains: params.q, mode: "insensitive" };
  }

  if (params.category) {
    where.category = { slug: params.category };
  }

  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    where.basePrice = {
      ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
      ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
    };
  }

  if (params.size !== undefined || params.color !== undefined) {
    where.variants = {
      some: {
        isActive: true,
        ...(params.size
          ? { size: { equals: params.size, mode: "insensitive" } }
          : {}),
        ...(params.color
          ? { colorName: { equals: params.color, mode: "insensitive" } }
          : {}),
      },
    };
  }

  return where;
}

function buildAdminWhere(params: AdminProductPageParams): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};

  if (params.q) {
    where.name = { contains: params.q, mode: "insensitive" };
  }

  if (params.category) {
    where.category = { slug: params.category };
  }

  if (params.status !== undefined) {
    where.status = params.status;
  }

  return where;
}

function buildOrderBy(
  sortBy: ProductSortField,
  order: SortOrder,
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sortBy) {
    case "basePrice":
      return [{ basePrice: order }, { id: "asc" }];
    case "name":
      return [{ name: order }, { id: "asc" }];
    case "createdAt":
      return [{ createdAt: order }, { id: "asc" }];
  }
}

export const productRepository: ProductRepository = {
  async findPublicPage(params) {
    const where = buildPublicWhere(params);

    const [items, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        include: productSummaryInclude,
        orderBy: buildOrderBy(params.sortBy, params.order),
        skip: params.skip,
        take: params.take,
      }),
      prisma.product.count({ where }),
    ]);

    return { items, total };
  },

  async findAdminPage(params) {
    const where = buildAdminWhere(params);

    const [items, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        include: productSummaryInclude,
        orderBy: buildOrderBy(params.sortBy, params.order),
        skip: params.skip,
        take: params.take,
      }),
      prisma.product.count({ where }),
    ]);

    return { items, total };
  },

  findPublicByIdentifier(identifier) {
    return prisma.product.findFirst({
      where: {
        status: "active",
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: publicProductDetailInclude,
    });
  },

  findById(id) {
    return prisma.product.findUnique({
      where: { id },
      include: productDetailInclude,
    });
  },

  async categoryExists(id) {
    const category = await prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });

    return category !== null;
  },

  create(data) {
    return prisma.product.create({
      data,
      include: productDetailInclude,
    });
  },

  update(id, data) {
    return prisma.product.update({
      where: { id },
      data,
      include: productDetailInclude,
    });
  },
};
