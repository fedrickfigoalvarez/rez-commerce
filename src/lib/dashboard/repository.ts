import type {
  OrderStatus,
  PaymentStatus,
  Prisma,
  ProductStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { LOW_STOCK_THRESHOLD } from "@/lib/dashboard/rules";

export type DashboardOrderDateRange = {
  from?: Date;
  before?: Date;
};

export type DashboardRecentOrderRecord = {
  id: string;
  createdAt: Date;
  total: number;
  status: OrderStatus;
  payment: {
    status: PaymentStatus;
  } | null;
  user: {
    id: string;
    name: string;
    email: string;
  };
};

export type DashboardLowStockVariantRecord = {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  stockQuantity: number;
  product: {
    id: string;
    name: string;
    status: ProductStatus;
  };
};

export type DashboardRepository = {
  countOrders(range?: DashboardOrderDateRange): Promise<number>;
  sumPaidRevenue(range?: DashboardOrderDateRange): Promise<number>;
  countProducts(): Promise<number>;
  countLowStockVariants(): Promise<number>;
  findRecentOrders(limit: number): Promise<DashboardRecentOrderRecord[]>;
  findLowStockVariants(limit: number): Promise<DashboardLowStockVariantRecord[]>;
};

function buildCreatedAtFilter(
  range?: DashboardOrderDateRange,
): Prisma.DateTimeFilter | undefined {
  if (!range || (!range.from && !range.before)) {
    return undefined;
  }

  return {
    ...(range.from ? { gte: range.from } : {}),
    ...(range.before ? { lt: range.before } : {}),
  };
}

const lowStockWhere = {
  isActive: true,
  stockQuantity: { lte: LOW_STOCK_THRESHOLD },
  product: { status: { not: "archived" } },
} satisfies Prisma.ProductVariantWhereInput;

export const dashboardRepository: DashboardRepository = {
  countOrders(range) {
    const createdAt = buildCreatedAtFilter(range);

    return prisma.order.count({
      where: createdAt ? { createdAt } : undefined,
    });
  },

  async sumPaidRevenue(range) {
    const createdAt = buildCreatedAtFilter(range);
    const result = await prisma.payment.aggregate({
      _sum: { amount: true },
      where: {
        status: "paid",
        ...(createdAt ? { order: { createdAt } } : {}),
      },
    });

    return result._sum.amount ?? 0;
  },

  countProducts() {
    return prisma.product.count();
  },

  countLowStockVariants() {
    return prisma.productVariant.count({ where: lowStockWhere });
  },

  findRecentOrders(limit) {
    return prisma.order.findMany({
      take: limit,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        createdAt: true,
        total: true,
        status: true,
        payment: {
          select: {
            status: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  },

  findLowStockVariants(limit) {
    return prisma.productVariant.findMany({
      where: lowStockWhere,
      orderBy: [{ stockQuantity: "asc" }, { sku: "asc" }],
      take: limit,
      select: {
        id: true,
        productId: true,
        sku: true,
        size: true,
        colorName: true,
        stockQuantity: true,
        product: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    });
  },
};
