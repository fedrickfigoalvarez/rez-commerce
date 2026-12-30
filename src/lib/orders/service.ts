import type {
  OrderStatus,
  PaymentStatus,
} from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/errors";
import {
  createPaginationMeta,
  type PaginationMeta,
  type PaginationQuery,
} from "@/lib/api/schemas";
import type { UserRole } from "@/lib/auth/roles";
import { getShippingConfig } from "@/lib/orders/config";
import {
  orderQueryRepository,
  orderRepository,
  type OrderQueryRepository,
  type OrderRepository,
  type OrderWithCheckoutDetails,
} from "@/lib/orders/repository";
import type { CheckoutInput } from "@/lib/orders/schemas";

export type OrderShippingDto = {
  recipientName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string | null;
};

export type OrderItemSnapshotDto = {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  sku: string;
  size: string;
  colorName: string;
  colorCode: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type OrderPaymentDto = {
  id: string;
  status: PaymentStatus;
  amount: number;
};

export type OrderDto = {
  id: string;
  addressId: string | null;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  total: number;
  shipping: OrderShippingDto;
  items: OrderItemSnapshotDto[];
  payment: OrderPaymentDto;
  createdAt: string;
  updatedAt: string;
};

export type OrderList = {
  items: OrderDto[];
  pagination: PaginationMeta;
};

function stockErrorMessage(productName: string, available: number): string {
  return available === 0
    ? `${productName} is out of stock.`
    : `Only ${available} ${
        available === 1 ? "unit" : "units"
      } of ${productName} ${available === 1 ? "is" : "are"} available.`;
}

export function toOrderDto(order: OrderWithCheckoutDetails): OrderDto {
  if (!order.payment) {
    throw new Error("Order is missing its payment record.");
  }

  return {
    id: order.id,
    addressId: order.addressId,
    status: order.status,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    shipping: {
      recipientName: order.shippingRecipientName,
      phoneNumber: order.shippingPhoneNumber,
      addressLine: order.shippingAddressLine,
      city: order.shippingCity,
      province: order.shippingProvince,
      postalCode: order.shippingPostalCode,
      notes: order.shippingNotes,
    },
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      sku: item.sku,
      size: item.size,
      colorName: item.colorName,
      colorCode: item.colorCode,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    payment: {
      id: order.payment.id,
      status: order.payment.status,
      amount: order.payment.amount,
    },
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

export async function createOrder(
  userId: string,
  input: CheckoutInput,
  repository: OrderRepository = orderRepository,
): Promise<OrderDto> {
  const { flatRate } = getShippingConfig();
  const result = await repository.createOrderFromCart({
    userId,
    addressId: input.addressId,
    shippingFee: flatRate,
  });

  switch (result.status) {
    case "created":
      return toOrderDto(result.order);
    case "address_not_found":
      throw ApiError.notFound("Shipping address not found.");
    case "cart_empty":
      throw ApiError.conflict("Your cart is empty.");
    case "item_unavailable":
      throw ApiError.conflict(
        `${result.productName} is no longer available. Remove it from your cart to continue.`,
      );
    case "insufficient_stock":
      throw ApiError.conflict(
        stockErrorMessage(result.productName, result.available),
      );
    case "stock_conflict":
      throw ApiError.conflict(
        "Stock changed during checkout. Please review your cart and try again.",
      );
    case "amount_out_of_range":
      throw ApiError.conflict("Order total exceeds the supported limit.");
  }
}

export async function listOrders(
  userId: string,
  query: PaginationQuery,
  repository: OrderQueryRepository = orderQueryRepository,
): Promise<OrderList> {
  const { items, total } = await repository.findPageByUser({
    userId,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    items: items.map(toOrderDto),
    pagination: createPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

export async function getOrderById(
  userId: string,
  role: UserRole,
  orderId: string,
  repository: OrderQueryRepository = orderQueryRepository,
): Promise<OrderDto> {
  const order = await repository.findByIdForActor({
    orderId,
    userId,
    isAdmin: role === "admin",
  });

  if (!order) {
    throw ApiError.notFound("Order not found.");
  }

  return toOrderDto(order);
}
