import type { OrderStatus } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
} from "@/lib/api/schemas";
import {
  adminOrderRepository,
  type AdminOrderRecord,
  type AdminOrderRepository,
} from "@/lib/orders/repository";
import { isAllowedAdminOrderStatusTransition } from "@/lib/orders/rules";
import type {
  AdminOrderListQuery,
  UpdateAdminOrderStatusInput,
} from "@/lib/orders/schemas";
import { toOrderDto, type OrderDto } from "@/lib/orders/service";

export type AdminOrderDto = OrderDto & {
  customer: {
    id: string;
    name: string;
    email: string;
  };
};

export type AdminOrderList = {
  items: AdminOrderDto[];
  pagination: PaginationMeta;
};

function toAdminOrderDto(order: AdminOrderRecord): AdminOrderDto {
  return {
    ...toOrderDto(order),
    customer: {
      id: order.user.id,
      name: order.user.name,
      email: order.user.email,
    },
  };
}

function invalidOrderTransitionError(
  from: OrderStatus,
  to: OrderStatus,
): ApiError {
  return new ApiError(
    "INVALID_STATUS_TRANSITION",
    `Order status cannot transition from ${from} to ${to}.`,
  );
}

export async function listAdminOrders(
  query: AdminOrderListQuery,
  repository: AdminOrderRepository = adminOrderRepository,
): Promise<AdminOrderList> {
  const { items, total } = await repository.findPage({
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    q: query.q,
    status: query.status,
    paymentStatus: query.paymentStatus,
  });

  return {
    items: items.map(toAdminOrderDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function getAdminOrderById(
  orderId: string,
  repository: AdminOrderRepository = adminOrderRepository,
): Promise<AdminOrderDto> {
  const order = await repository.findById(orderId);

  if (!order) {
    throw ApiError.notFound("Order not found.");
  }

  return toAdminOrderDto(order);
}

export async function updateAdminOrderStatus(
  orderId: string,
  input: UpdateAdminOrderStatusInput,
  repository: AdminOrderRepository = adminOrderRepository,
): Promise<AdminOrderDto> {
  const existing = await repository.findById(orderId);

  if (!existing) {
    throw ApiError.notFound("Order not found.");
  }

  if (!isAllowedAdminOrderStatusTransition(existing.status, input.status)) {
    throw invalidOrderTransitionError(existing.status, input.status);
  }

  const updated = await repository.updateStatusIfCurrent({
    orderId,
    expectedStatus: existing.status,
    nextStatus: input.status,
  });

  if (!updated) {
    const current = await repository.findById(orderId);

    if (!current) {
      throw ApiError.notFound("Order not found.");
    }

    throw invalidOrderTransitionError(current.status, input.status);
  }

  return toAdminOrderDto(updated);
}
