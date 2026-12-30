import { describe, expect, test } from "bun:test";
import { buildOrderReceipt } from "@/lib/orders/receipt";
import type { OrderDto } from "@/lib/orders/service";

function makeOrder(overrides: Partial<OrderDto> = {}): OrderDto {
  return {
    id: "order-1",
    addressId: "address-1",
    status: "processing",
    subtotal: 518000,
    shippingFee: 20000,
    total: 538000,
    shipping: {
      recipientName: "Ayu Lestari",
      phoneNumber: "+62 812-3456-7890",
      addressLine: "Jl. Melati No. 12",
      city: "Bandung",
      province: "Jawa Barat",
      postalCode: "40115",
      notes: null,
    },
    items: [
      {
        id: "order-item-1",
        productId: "product-1",
        variantId: "variant-1",
        productName: "Linen Shirt",
        sku: "LINEN-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: "#D8C3A5",
        unitPrice: 259000,
        quantity: 2,
        lineTotal: 518000,
      },
    ],
    payment: {
      id: "payment-1",
      status: "paid",
      amount: 538000,
    },
    createdAt: "2026-12-29T10:00:00.000Z",
    updatedAt: "2026-12-29T10:01:00.000Z",
    ...overrides,
  };
}

describe("buildOrderReceipt", () => {
  test("builds a receipt for a paid order from its stored snapshot", () => {
    const order = makeOrder();
    const result = buildOrderReceipt(order);

    expect(result).toEqual({
      status: "available",
      receipt: {
        order,
        itemCount: 2,
      },
    });
    expect(result.status === "available" && result.receipt.order.total).toBe(538000);
    expect(result.status === "available" && result.receipt.order.subtotal).toBe(518000);
    expect(result.status === "available" && result.receipt.order.shippingFee).toBe(20000);
    expect(result.status === "available" && result.receipt.order.items[0]?.lineTotal).toBe(518000);
  });

  test.each(["pending", "failed", "refunded"] as const)(
    "does not build a receipt for a %s payment",
    (status) => {
      const order = makeOrder({
        payment: { id: "payment-1", status, amount: 538000 },
      });

      expect(buildOrderReceipt(order)).toEqual({ status: "unpaid", order });
    },
  );
});
