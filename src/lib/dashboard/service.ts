import type {
  OrderStatus,
  PaymentStatus,
  ProductStatus,
} from "@/generated/prisma/client";
import {
  dashboardRepository,
  type DashboardOrderDateRange,
  type DashboardRepository,
} from "@/lib/dashboard/repository";
import {
  LOW_STOCK_LIST_LIMIT,
  RECENT_ORDER_LIMIT,
} from "@/lib/dashboard/rules";
import type { DashboardQuery } from "@/lib/dashboard/schemas";

export type DashboardPeriodDto = {
  from: string | null;
  to: string | null;
};

export type DashboardMetricsDto = {
  totalOrders: number;
  paidRevenue: number;
  productCount: number;
  lowStockVariantCount: number;
};

export type DashboardRecentOrderDto = {
  id: string;
  createdAt: string;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus | null;
  customer: {
    id: string;
    name: string;
    email: string;
  };
};

export type DashboardLowStockVariantDto = {
  id: string;
  productId: string;
  productName: string;
  productStatus: ProductStatus;
  sku: string;
  size: string;
  colorName: string;
  stockQuantity: number;
};

export type AdminDashboardDto = {
  period: DashboardPeriodDto;
  metrics: DashboardMetricsDto;
  recentOrders: DashboardRecentOrderDto[];
  lowStockVariants: DashboardLowStockVariantDto[];
};

function startOfUtcDay(dateOnly: string): Date {
  const [year, month, day] = dateOnly.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return date;
}

function dayAfterUtcDay(dateOnly: string): Date {
  const start = startOfUtcDay(dateOnly);

  const nextDay = new Date(start);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  return nextDay;
}

function buildOrderDateRange(
  query: DashboardQuery,
): DashboardOrderDateRange | undefined {
  if (!query.from && !query.to) {
    return undefined;
  }

  return {
    ...(query.from ? { from: startOfUtcDay(query.from) } : {}),
    ...(query.to ? { before: dayAfterUtcDay(query.to) } : {}),
  };
}

export async function getAdminDashboardSummary(
  query: DashboardQuery,
  repository: DashboardRepository = dashboardRepository,
): Promise<AdminDashboardDto> {
  const dateRange = buildOrderDateRange(query);
  const [
    totalOrders,
    paidRevenue,
    productCount,
    lowStockVariantCount,
    recentOrders,
    lowStockVariants,
  ] = await Promise.all([
    repository.countOrders(dateRange),
    repository.sumPaidRevenue(dateRange),
    repository.countProducts(),
    repository.countLowStockVariants(),
    repository.findRecentOrders(RECENT_ORDER_LIMIT),
    repository.findLowStockVariants(LOW_STOCK_LIST_LIMIT),
  ]);

  return {
    period: {
      from: query.from ?? null,
      to: query.to ?? null,
    },
    metrics: {
      totalOrders,
      paidRevenue,
      productCount,
      lowStockVariantCount,
    },
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      createdAt: order.createdAt.toISOString(),
      total: order.total,
      status: order.status,
      paymentStatus: order.payment?.status ?? null,
      customer: {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
      },
    })),
    lowStockVariants: lowStockVariants.map((variant) => ({
      id: variant.id,
      productId: variant.productId,
      productName: variant.product.name,
      productStatus: variant.product.status,
      sku: variant.sku,
      size: variant.size,
      colorName: variant.colorName,
      stockQuantity: variant.stockQuantity,
    })),
  };
}
