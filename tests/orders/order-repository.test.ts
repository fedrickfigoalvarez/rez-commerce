import { beforeEach, describe, expect, mock, test } from "bun:test";
import { Prisma } from "@/generated/prisma/client";

type FakeProduct = {
  id: string;
  name: string;
  basePrice: number;
  status: "active" | "archived";
};

type FakeVariant = {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  colorCode: string | null;
  priceAdjustment: number;
  stockQuantity: number;
  isActive: boolean;
};

type FakeCartItem = {
  id: string;
  cartId: string;
  variantId: string;
  quantity: number;
  createdAt: Date;
  updatedAt: Date;
  variant: FakeVariant & { product: FakeProduct };
};

type FakeAddress = {
  id: string;
  userId: string;
  recipientName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string | null;
};

type FakeState = {
  address: FakeAddress | null;
  cartExists: boolean;
  items: FakeCartItem[];
  createdOrder: Record<string, unknown> | null;
  failStockVariantId: string | null;
};

type TransactionCallback = (tx: unknown) => Promise<unknown>;

const createdAt = new Date("2026-12-29T10:00:00.000Z");
const updatedAt = new Date("2026-12-29T10:01:00.000Z");

let state: FakeState;
let transactionRunner:
  | ((callback: TransactionCallback, options: unknown) => Promise<unknown>)
  | null = null;
let transactionAttempts = 0;
let lastTransactionOptions: unknown = null;
let callOrder: string[] = [];
let stockUpdateCalls: Array<{
  where: Record<string, unknown>;
  data: Record<string, unknown>;
}> = [];

mock.module("@/lib/db/prisma", () => ({
  prisma: {
    $transaction: (callback: TransactionCallback, options: unknown) => {
      if (!transactionRunner) {
        throw new Error("Transaction runner is not configured.");
      }

      return transactionRunner(callback, options);
    },
  },
}));

const { orderRepository } = await import("@/lib/orders/repository");

function makeItem(
  overrides: {
    id?: string;
    variantId?: string;
    quantity?: number;
    stockQuantity?: number;
    isActive?: boolean;
    productStatus?: "active" | "archived";
    basePrice?: number;
    priceAdjustment?: number;
  } = {},
): FakeCartItem {
  const variantId = overrides.variantId ?? "variant-1";

  return {
    id: overrides.id ?? `cart-item-${variantId}`,
    cartId: "cart-1",
    variantId,
    quantity: overrides.quantity ?? 2,
    createdAt,
    updatedAt,
    variant: {
      id: variantId,
      productId: `product-${variantId}`,
      sku: `SKU-${variantId}`,
      size: "M",
      colorName: "Sand",
      colorCode: "#D8C3A5",
      priceAdjustment: overrides.priceAdjustment ?? 10000,
      stockQuantity: overrides.stockQuantity ?? 12,
      isActive: overrides.isActive ?? true,
      product: {
        id: `product-${variantId}`,
        name: "Linen Shirt",
        basePrice: overrides.basePrice ?? 249000,
        status: overrides.productStatus ?? "active",
      },
    },
  };
}

function makeState(overrides: Partial<FakeState> = {}): FakeState {
  return {
    address: {
      id: "address-1",
      userId: "user-1",
      recipientName: "Ayu Lestari",
      phoneNumber: "+62 812-3456-7890",
      addressLine: "Jl. Melati No. 12",
      city: "Bandung",
      province: "Jawa Barat",
      postalCode: "40115",
      notes: null,
    },
    cartExists: true,
    items: [makeItem()],
    createdOrder: null,
    failStockVariantId: null,
    ...overrides,
  };
}

function createFakeTx(txState: FakeState) {
  return {
    address: {
      findFirst: async ({ where }: { where: { id: string; userId: string } }) => {
        callOrder.push("address.findFirst");
        const address = txState.address;

        if (
          address &&
          address.id === where.id &&
          address.userId === where.userId
        ) {
          return address;
        }

        return null;
      },
    },
    $queryRaw: async () => {
      callOrder.push("lockCart");
      return txState.cartExists ? [{ id: "cart-1" }] : [];
    },
    cart: {
      findUnique: async () => {
        callOrder.push("cart.findUnique");

        if (!txState.cartExists) {
          return null;
        }

        return { id: "cart-1", items: txState.items };
      },
    },
    productVariant: {
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          id: string;
          isActive?: boolean;
          stockQuantity?: { gte: number };
          product?: { status: string };
        };
        data: { stockQuantity: { decrement: number } };
      }) => {
        callOrder.push(`updateStock:${where.id}`);
        stockUpdateCalls.push({ where, data });

        if (txState.failStockVariantId === where.id) {
          return { count: 0 };
        }

        const item = txState.items.find(
          (candidate) => candidate.variant.id === where.id,
        );

        if (
          !item ||
          item.variant.isActive !== (where.isActive ?? true) ||
          item.variant.product.status !== (where.product?.status ?? "active") ||
          item.variant.stockQuantity <
            (where.stockQuantity?.gte ?? Number.NEGATIVE_INFINITY)
        ) {
          return { count: 0 };
        }

        item.variant.stockQuantity -= data.stockQuantity.decrement;
        return { count: 1 };
      },
    },
    order: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        callOrder.push("order.create");
        txState.createdOrder = data;

        const items = data.items as {
          create: Array<Record<string, unknown>>;
        };
        const payment = data.payment as {
          create: { status: string; amount: number };
        };

        return {
          id: "order-1",
          userId: data.userId,
          addressId: data.addressId,
          status: data.status,
          subtotal: data.subtotal,
          shippingFee: data.shippingFee,
          total: data.total,
          shippingRecipientName: data.shippingRecipientName,
          shippingPhoneNumber: data.shippingPhoneNumber,
          shippingAddressLine: data.shippingAddressLine,
          shippingCity: data.shippingCity,
          shippingProvince: data.shippingProvince,
          shippingPostalCode: data.shippingPostalCode,
          shippingNotes: data.shippingNotes,
          stockRestoredAt: null,
          createdAt,
          updatedAt,
          items: items.create.map((item, index) => ({
            id: `order-item-${index + 1}`,
            orderId: "order-1",
            ...item,
            createdAt,
          })),
          payment: {
            id: "payment-1",
            orderId: "order-1",
            status: payment.create.status,
            amount: payment.create.amount,
            snapToken: null,
            snapRedirectUrl: null,
            providerTransactionId: null,
            providerStatus: null,
            fraudStatus: null,
            paymentType: null,
            paidAt: null,
            failedAt: null,
            createdAt,
            updatedAt,
          },
        };
      },
    },
    cartItem: {
      deleteMany: async ({
        where,
      }: {
        where: { cartId: string; id: { in: string[] } };
      }) => {
        callOrder.push("deleteCartItems");
        const before = txState.items.length;
        txState.items = txState.items.filter(
          (item) =>
            item.cartId !== where.cartId || !where.id.in.includes(item.id),
        );

        return { count: before - txState.items.length };
      },
    },
  };
}

beforeEach(() => {
  state = makeState();
  transactionAttempts = 0;
  lastTransactionOptions = null;
  callOrder = [];
  stockUpdateCalls = [];
  transactionRunner = async (callback, options) => {
    transactionAttempts += 1;
    lastTransactionOptions = options;
    const snapshot = structuredClone(state);

    try {
      return await callback(createFakeTx(state));
    } catch (error) {
      Object.assign(state, snapshot);
      throw error;
    }
  };
});

describe("orderRepository.createOrderFromCart", () => {
  test("creates order snapshots, deducts stock, creates pending payment, and clears cart atomically", async () => {
    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result.status).toBe("created");
    if (result.status !== "created") {
      return;
    }

    expect(result.order).toMatchObject({
      id: "order-1",
      userId: "user-1",
      addressId: "address-1",
      status: "pending",
      subtotal: 518000,
      shippingFee: 20000,
      total: 538000,
      shippingRecipientName: "Ayu Lestari",
      payment: {
        status: "pending",
        amount: 538000,
      },
      items: [
        {
          productId: "product-variant-1",
          variantId: "variant-1",
          productName: "Linen Shirt",
          sku: "SKU-variant-1",
          size: "M",
          colorName: "Sand",
          colorCode: "#D8C3A5",
          unitPrice: 259000,
          quantity: 2,
          lineTotal: 518000,
        },
      ],
    });
    expect(state.items).toHaveLength(0);
    expect(state.createdOrder).not.toBeNull();
    expect(lastTransactionOptions).toEqual({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transactionAttempts).toBe(1);
    expect(callOrder.indexOf("lockCart")).toBeLessThan(
      callOrder.indexOf("cart.findUnique"),
    );
    expect(callOrder.indexOf("order.create")).toBeLessThan(
      callOrder.indexOf("deleteCartItems"),
    );
    expect(stockUpdateCalls).toEqual([
      {
        where: {
          id: "variant-1",
          isActive: true,
          stockQuantity: { gte: 2 },
          product: { status: "active" },
        },
        data: { stockQuantity: { decrement: 2 } },
      },
    ]);
  });

  test("prevents duplicate orders after a successful checkout clears the cart", async () => {
    const first = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });
    const second = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(first.status).toBe("created");
    expect(second).toEqual({ status: "cart_empty" });
    expect(transactionAttempts).toBe(2);
    expect(callOrder.filter((call) => call === "order.create")).toHaveLength(
      1,
    );
  });

  test("rejects an address that does not belong to the user", async () => {
    state.address = { ...makeState().address!, userId: "other-user" };

    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result).toEqual({ status: "address_not_found" });
    expect(callOrder).toEqual(["address.findFirst"]);
    expect(stockUpdateCalls).toHaveLength(0);
    expect(state.items).toHaveLength(1);
  });

  test("rejects a cart item when stock is insufficient without partial writes", async () => {
    state.items = [makeItem({ quantity: 3, stockQuantity: 2 })];

    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result).toEqual({
      status: "insufficient_stock",
      productName: "Linen Shirt",
      available: 2,
      requested: 3,
    });
    expect(stockUpdateCalls).toHaveLength(0);
    expect(state.createdOrder).toBeNull();
    expect(state.items).toHaveLength(1);
    expect(state.items[0]?.variant.stockQuantity).toBe(2);
  });

  test("rejects unavailable products or variants without writes", async () => {
    state.items = [makeItem({ isActive: false })];

    const inactiveResult = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    state.items = [makeItem({ productStatus: "archived" })];

    const archivedResult = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(inactiveResult).toEqual({
      status: "item_unavailable",
      productName: "Linen Shirt",
    });
    expect(archivedResult).toEqual({
      status: "item_unavailable",
      productName: "Linen Shirt",
    });
    expect(stockUpdateCalls).toHaveLength(0);
    expect(state.createdOrder).toBeNull();
  });

  test("rolls back partial stock deductions and retries on stock contention", async () => {
    state.items = [
      makeItem({ variantId: "variant-1" }),
      makeItem({ variantId: "variant-2" }),
    ];
    state.failStockVariantId = "variant-2";

    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result).toEqual({ status: "stock_conflict" });
    expect(transactionAttempts).toBe(3);
    expect(state.createdOrder).toBeNull();
    expect(state.items).toHaveLength(2);
    expect(state.items.map((item) => item.variant.stockQuantity)).toEqual([
      12, 12,
    ]);
    expect(callOrder).not.toContain("order.create");
    expect(callOrder).not.toContain("deleteCartItems");
  });

  test("rejects totals beyond the database integer range before writes", async () => {
    state.items = [makeItem({ basePrice: 2_147_483_647, priceAdjustment: 1 })];

    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result).toEqual({ status: "amount_out_of_range" });
    expect(stockUpdateCalls).toHaveLength(0);
    expect(state.createdOrder).toBeNull();
  });

  test("retries after a stock contention conflict and succeeds once stock is available", async () => {
    state.items = [
      makeItem({ variantId: "variant-1" }),
      makeItem({ variantId: "variant-2" }),
    ];
    state.failStockVariantId = "variant-2";
    const baseRunner = transactionRunner;
    let attempts = 0;

    transactionRunner = async (callback, options) => {
      attempts += 1;

      if (attempts === 2) {
        state.failStockVariantId = null;
      }

      if (!baseRunner) {
        throw new Error("Base transaction runner is not configured.");
      }

      return baseRunner(callback, options);
    };

    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result.status).toBe("created");
    if (result.status !== "created") {
      return;
    }

    expect(attempts).toBe(2);
    expect(transactionAttempts).toBe(2);
    expect(state.items).toHaveLength(0);
    expect(state.createdOrder).not.toBeNull();
    expect(
      stockUpdateCalls.filter((call) => call.where.id === "variant-2"),
    ).toHaveLength(2);
  });

  test("retries serializable transaction conflicts before completing checkout", async () => {
    const baseRunner = transactionRunner;
    let attempts = 0;

    transactionRunner = async (callback, options) => {
      attempts += 1;

      if (attempts === 1) {
        throw new Prisma.PrismaClientKnownRequestError(
          "serialization conflict",
          {
            code: "P2034",
            clientVersion: "test",
          },
        );
      }

      if (!baseRunner) {
        throw new Error("Base transaction runner is not configured.");
      }

      return baseRunner(callback, options);
    };

    const result = await orderRepository.createOrderFromCart({
      userId: "user-1",
      addressId: "address-1",
      shippingFee: 20000,
    });

    expect(result.status).toBe("created");
    expect(attempts).toBe(2);
    expect(transactionAttempts).toBe(1);
    expect(state.items).toHaveLength(0);
  });

  test("stops retrying after three serializable transaction conflicts", async () => {
    let attempts = 0;

    transactionRunner = async () => {
      attempts += 1;
      throw new Prisma.PrismaClientKnownRequestError(
        "serialization conflict",
        {
          code: "P2034",
          clientVersion: "test",
        },
      );
    };

    await expect(
      orderRepository.createOrderFromCart({
        userId: "user-1",
        addressId: "address-1",
        shippingFee: 20000,
      }),
    ).rejects.toThrow("serialization conflict");

    expect(attempts).toBe(3);
    expect(state.createdOrder).toBeNull();
  });
});
