import { describe, expect, mock, test } from "bun:test";
import { ApiError } from "@/lib/api/errors";
import type { PaymentStatusRepository } from "@/lib/payments/status-repository";

mock.module("server-only", () => ({}));
mock.module("@/lib/db/prisma", () => ({ prisma: {} }));

const { getOrderPaymentStatus } = await import(
  "@/lib/payments/status-service"
);

function createRepository(
  findOrderPaymentStatus: PaymentStatusRepository["findOrderPaymentStatus"],
): PaymentStatusRepository {
  return { findOrderPaymentStatus };
}

describe("getOrderPaymentStatus", () => {
  test("returns server-stored order and payment statuses for the owner", async () => {
    const calls: Array<{ userId: string; orderId: string }> = [];
    const result = await getOrderPaymentStatus(
      "user-1",
      "order-1",
      createRepository(async (params) => {
        calls.push(params);
        return {
          id: "order-1",
          status: "processing",
          payment: { status: "paid" },
        };
      }),
    );

    expect(calls).toEqual([{ userId: "user-1", orderId: "order-1" }]);
    expect(result).toEqual({
      orderId: "order-1",
      orderStatus: "processing",
      paymentStatus: "paid",
    });
  });

  test("hides missing and non-owned orders", async () => {
    let caught: unknown;

    try {
      await getOrderPaymentStatus(
        "user-1",
        "other-order",
        createRepository(async () => null),
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  test("hides orders without a payment record", async () => {
    await expect(
      getOrderPaymentStatus(
        "user-1",
        "order-1",
        createRepository(async () => ({
          id: "order-1",
          status: "pending",
          payment: null,
        })),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
