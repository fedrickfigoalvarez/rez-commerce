import type { OrderDto } from "@/lib/orders/service";

export type OrderReceipt = {
  order: OrderDto;
  itemCount: number;
};

export type OrderReceiptResult =
  | { status: "available"; receipt: OrderReceipt }
  | { status: "unpaid"; order: OrderDto };

export function buildOrderReceipt(order: OrderDto): OrderReceiptResult {
  if (order.payment.status !== "paid") {
    return { status: "unpaid", order };
  }

  return {
    status: "available",
    receipt: {
      order,
      itemCount: order.items.reduce(
        (total, item) => total + item.quantity,
        0,
      ),
    },
  };
}
