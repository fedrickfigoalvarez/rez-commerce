import type { OrderStatus } from "@/generated/prisma/client";

export const MAX_ORDER_AMOUNT = 2_147_483_647;

const ADMIN_ORDER_STATUS_TRANSITIONS: Partial<
  Record<OrderStatus, OrderStatus>
> = {
  processing: "shipped",
  shipped: "delivered",
};

export function getAllowedAdminOrderStatusTransition(
  from: OrderStatus,
): OrderStatus | null {
  return ADMIN_ORDER_STATUS_TRANSITIONS[from] ?? null;
}

export function isAllowedAdminOrderStatusTransition(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return getAllowedAdminOrderStatusTransition(from) === to;
}

export type CheckoutLinePricing =
  | { ok: true; unitPrice: number; lineTotal: number }
  | { ok: false };

export type CheckoutTotals =
  | { ok: true; subtotal: number; total: number }
  | { ok: false };

function isOrderAmount(value: number): boolean {
  return (
    Number.isSafeInteger(value) && value >= 0 && value <= MAX_ORDER_AMOUNT
  );
}

export function calculateCheckoutLinePricing({
  basePrice,
  priceAdjustment,
  quantity,
}: {
  basePrice: number;
  priceAdjustment: number;
  quantity: number;
}): CheckoutLinePricing {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    return { ok: false };
  }

  const unitPrice = basePrice + priceAdjustment;

  if (!isOrderAmount(unitPrice)) {
    return { ok: false };
  }

  const lineTotal = unitPrice * quantity;

  if (!isOrderAmount(lineTotal)) {
    return { ok: false };
  }

  return { ok: true, unitPrice, lineTotal };
}

export function calculateCheckoutTotals(
  lineTotals: readonly number[],
  shippingFee: number,
): CheckoutTotals {
  if (!isOrderAmount(shippingFee)) {
    return { ok: false };
  }

  let subtotal = 0;

  for (const lineTotal of lineTotals) {
    if (!isOrderAmount(lineTotal)) {
      return { ok: false };
    }

    subtotal += lineTotal;

    if (!isOrderAmount(subtotal)) {
      return { ok: false };
    }
  }

  const total = subtotal + shippingFee;

  if (!isOrderAmount(total)) {
    return { ok: false };
  }

  return { ok: true, subtotal, total };
}
