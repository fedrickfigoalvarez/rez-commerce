import {
  Prisma,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Payment,
  type PaymentStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  calculateCheckoutLinePricing,
  calculateCheckoutTotals,
} from "@/lib/orders/rules";

export type OrderWithCheckoutDetails = Order & {
  items: OrderItem[];
  payment: Payment | null;
};

export type AdminOrderRecord = OrderWithCheckoutDetails & {
  user: {
    id: string;
    name: string;
    email: string;
  };
};

export type CreateOrderFromCartParams = {
  userId: string;
  addressId: string;
  shippingFee: number;
};

export type CreateOrderRecordResult =
  | { status: "created"; order: OrderWithCheckoutDetails }
  | { status: "address_not_found" }
  | { status: "cart_empty" }
  | { status: "item_unavailable"; productName: string }
  | {
      status: "insufficient_stock";
      productName: string;
      available: number;
      requested: number;
    }
  | { status: "stock_conflict" }
  | { status: "amount_out_of_range" };

export type OrderRepository = {
  createOrderFromCart(
    params: CreateOrderFromCartParams,
  ): Promise<CreateOrderRecordResult>;
};

export type OrderPageParams = {
  userId: string;
  skip: number;
  take: number;
};

export type OrderDetailParams = {
  orderId: string;
  userId: string;
  isAdmin: boolean;
};

export type OrderQueryRepository = {
  findPageByUser(
    params: OrderPageParams,
  ): Promise<{ items: OrderWithCheckoutDetails[]; total: number }>;
  findByIdForActor(
    params: OrderDetailParams,
  ): Promise<OrderWithCheckoutDetails | null>;
};

export type AdminOrderPageParams = {
  skip: number;
  take: number;
  q?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
};

export type UpdateOrderStatusParams = {
  orderId: string;
  expectedStatus: OrderStatus;
  nextStatus: OrderStatus;
};

export type AdminOrderRepository = {
  findPage(
    params: AdminOrderPageParams,
  ): Promise<{ items: AdminOrderRecord[]; total: number }>;
  findById(orderId: string): Promise<AdminOrderRecord | null>;
  updateStatusIfCurrent(
    params: UpdateOrderStatusParams,
  ): Promise<AdminOrderRecord | null>;
};

const checkoutCartItemInclude = {
  variant: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          basePrice: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.CartItemInclude;

type CheckoutCartItem = Prisma.CartItemGetPayload<{
  include: typeof checkoutCartItemInclude;
}>;

const orderInclude = {
  items: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
  payment: true,
} satisfies Prisma.OrderInclude;

const adminOrderInclude = {
  ...orderInclude,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.OrderInclude;

type CheckoutLine = {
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

type CheckoutLinesResult =
  | { status: "ok"; lines: CheckoutLine[] }
  | { status: "item_unavailable"; productName: string }
  | {
      status: "insufficient_stock";
      productName: string;
      available: number;
      requested: number;
    }
  | { status: "amount_out_of_range" };

const MAX_TRANSACTION_ATTEMPTS = 3;

class StockUpdateConflictError extends Error {
  readonly variantId: string;

  constructor(variantId: string) {
    super(`Stock changed for variant ${variantId}.`);
    this.name = "StockUpdateConflictError";
    this.variantId = variantId;
  }
}

function isRetryableTransactionError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2034" || error.code === "P2002")
  );
}

function resolveCheckoutLines(
  items: CheckoutCartItem[],
): CheckoutLinesResult {
  const lines: CheckoutLine[] = [];

  for (const item of items) {
    const { variant } = item;
    const { product } = variant;

    if (!variant.isActive || product.status !== "active") {
      return { status: "item_unavailable", productName: product.name };
    }

    if (item.quantity > variant.stockQuantity) {
      return {
        status: "insufficient_stock",
        productName: product.name,
        available: Math.max(variant.stockQuantity, 0),
        requested: item.quantity,
      };
    }

    const pricing = calculateCheckoutLinePricing({
      basePrice: product.basePrice,
      priceAdjustment: variant.priceAdjustment,
      quantity: item.quantity,
    });

    if (!pricing.ok) {
      return { status: "amount_out_of_range" };
    }

    lines.push({
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      sku: variant.sku,
      size: variant.size,
      colorName: variant.colorName,
      colorCode: variant.colorCode,
      unitPrice: pricing.unitPrice,
      quantity: item.quantity,
      lineTotal: pricing.lineTotal,
    });
  }

  return { status: "ok", lines };
}

async function runCheckoutTransaction(
  params: CreateOrderFromCartParams,
): Promise<CreateOrderRecordResult> {
  return prisma.$transaction(
    async (tx) => {
      const address = await tx.address.findFirst({
        where: { id: params.addressId, userId: params.userId },
      });

      if (!address) {
        return { status: "address_not_found" };
      }

      const lockedCarts = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "carts" WHERE "userId" = ${params.userId} FOR UPDATE
      `;

      if (lockedCarts.length === 0) {
        return { status: "cart_empty" };
      }

      const cart = await tx.cart.findUnique({
        where: { userId: params.userId },
        select: {
          id: true,
          items: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: checkoutCartItemInclude,
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        return { status: "cart_empty" };
      }

      const linesResult = resolveCheckoutLines(cart.items);

      if (linesResult.status !== "ok") {
        return linesResult;
      }

      const totals = calculateCheckoutTotals(
        linesResult.lines.map((line) => line.lineTotal),
        params.shippingFee,
      );

      if (!totals.ok) {
        return { status: "amount_out_of_range" };
      }

      const stockLines = [...linesResult.lines].sort((left, right) =>
        left.variantId.localeCompare(right.variantId),
      );

      for (const line of stockLines) {
        const updated = await tx.productVariant.updateMany({
          where: {
            id: line.variantId,
            isActive: true,
            stockQuantity: { gte: line.quantity },
            product: { status: "active" },
          },
          data: {
            stockQuantity: { decrement: line.quantity },
          },
        });

        if (updated.count !== 1) {
          throw new StockUpdateConflictError(line.variantId);
        }
      }

      const order = await tx.order.create({
        data: {
          userId: params.userId,
          addressId: address.id,
          status: "pending",
          subtotal: totals.subtotal,
          shippingFee: params.shippingFee,
          total: totals.total,
          shippingRecipientName: address.recipientName,
          shippingPhoneNumber: address.phoneNumber,
          shippingAddressLine: address.addressLine,
          shippingCity: address.city,
          shippingProvince: address.province,
          shippingPostalCode: address.postalCode,
          shippingNotes: address.notes,
          items: {
            create: linesResult.lines.map((line) => ({
              productId: line.productId,
              variantId: line.variantId,
              productName: line.productName,
              sku: line.sku,
              size: line.size,
              colorName: line.colorName,
              colorCode: line.colorCode,
              unitPrice: line.unitPrice,
              quantity: line.quantity,
              lineTotal: line.lineTotal,
            })),
          },
          payment: {
            create: {
              status: "pending",
              amount: totals.total,
            },
          },
        },
        include: orderInclude,
      });

      await tx.cartItem.deleteMany({
        where: {
          cartId: cart.id,
          id: { in: cart.items.map((item) => item.id) },
        },
      });

      return { status: "created", order };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export const orderRepository: OrderRepository = {
  async createOrderFromCart(params) {
    for (
      let attempt = 1;
      attempt <= MAX_TRANSACTION_ATTEMPTS;
      attempt += 1
    ) {
      try {
        return await runCheckoutTransaction(params);
      } catch (error) {
        if (error instanceof StockUpdateConflictError) {
          if (attempt < MAX_TRANSACTION_ATTEMPTS) {
            continue;
          }

          return { status: "stock_conflict" };
        }

        if (
          isRetryableTransactionError(error) &&
          attempt < MAX_TRANSACTION_ATTEMPTS
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unable to create order.");
  },
};

export const orderQueryRepository: OrderQueryRepository = {
  async findPageByUser({ userId, skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where: { userId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take,
        include: orderInclude,
      }),
      prisma.order.count({ where: { userId } }),
    ]);

    return { items, total };
  },

  findByIdForActor({ orderId, userId, isAdmin }) {
    return prisma.order.findFirst({
      where: isAdmin ? { id: orderId } : { id: orderId, userId },
      include: orderInclude,
    });
  },
};

function buildAdminOrderWhere(
  params: AdminOrderPageParams,
): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};

  if (params.status !== undefined) {
    where.status = params.status;
  }

  if (params.paymentStatus !== undefined) {
    where.payment = { is: { status: params.paymentStatus } };
  }

  if (params.q) {
    where.OR = [
      { id: { contains: params.q, mode: "insensitive" } },
      {
        shippingRecipientName: {
          contains: params.q,
          mode: "insensitive",
        },
      },
      {
        shippingPhoneNumber: {
          contains: params.q,
          mode: "insensitive",
        },
      },
      { user: { name: { contains: params.q, mode: "insensitive" } } },
      { user: { email: { contains: params.q, mode: "insensitive" } } },
    ];
  }

  return where;
}

export const adminOrderRepository: AdminOrderRepository = {
  async findPage(params) {
    const where = buildAdminOrderWhere(params);

    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: params.skip,
        take: params.take,
        include: adminOrderInclude,
      }),
      prisma.order.count({ where }),
    ]);

    return { items, total };
  },

  findById(orderId) {
    return prisma.order.findUnique({
      where: { id: orderId },
      include: adminOrderInclude,
    });
  },

  async updateStatusIfCurrent({ orderId, expectedStatus, nextStatus }) {
    const updated = await prisma.order.updateMany({
      where: { id: orderId, status: expectedStatus },
      data: { status: nextStatus },
    });

    if (updated.count !== 1) {
      return null;
    }

    return prisma.order.findUnique({
      where: { id: orderId },
      include: adminOrderInclude,
    });
  },
};
