import { describe, expect, test } from "bun:test";
import type { OrderStatus } from "@/generated/prisma/client";
import {
  ADMIN_ORDER_PAGE_SIZE,
  ADMIN_ORDER_SEARCH_MAX_LENGTH,
  buildAdminOrderListQuery,
  getAdminOrderStatusAction,
  getAdminOrderStatusNote,
  parseAdminOrderListParams,
} from "@/lib/orders/admin-ui";
import { isAllowedAdminOrderStatusTransition } from "@/lib/orders/rules";

describe("parseAdminOrderListParams", () => {
  test("returns defaults when parameters are missing or invalid", () => {
    expect(
      parseAdminOrderListParams(
        new URLSearchParams("page=0&status=lost&paymentStatus=unknown"),
      ),
    ).toEqual({
      page: 1,
      q: "",
      status: "",
      paymentStatus: "",
    });
    expect(parseAdminOrderListParams(new URLSearchParams("page=abc"))).toEqual({
      page: 1,
      q: "",
      status: "",
      paymentStatus: "",
    });
  });

  test("parses valid filters, page, and a trimmed, bounded search", () => {
    const longSearch = `  ${"a".repeat(ADMIN_ORDER_SEARCH_MAX_LENGTH + 10)}  `;

    expect(
      parseAdminOrderListParams(
        new URLSearchParams({
          page: "3",
          q: longSearch,
          status: "processing",
          paymentStatus: "paid",
        }),
      ),
    ).toEqual({
      page: 3,
      q: "a".repeat(ADMIN_ORDER_SEARCH_MAX_LENGTH),
      status: "processing",
      paymentStatus: "paid",
    });
  });
});

describe("buildAdminOrderListQuery", () => {
  test("includes pagination and only active filters", () => {
    expect(
      buildAdminOrderListQuery({
        page: 2,
        q: "Ayu Lestari",
        status: "processing",
        paymentStatus: "paid",
      }),
    ).toBe(
      `page=2&limit=${ADMIN_ORDER_PAGE_SIZE}&q=Ayu+Lestari&status=processing&paymentStatus=paid`,
    );

    expect(
      buildAdminOrderListQuery({
        page: 1,
        q: "",
        status: "",
        paymentStatus: "",
      }),
    ).toBe(`page=1&limit=${ADMIN_ORDER_PAGE_SIZE}`);
  });
});

describe("admin order status UI helpers", () => {
  test("offers only the server-allowed fulfillment transition for each status", () => {
    const statuses: OrderStatus[] = [
      "pending",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    for (const status of statuses) {
      const action = getAdminOrderStatusAction(status);

      if (status === "processing" || status === "shipped") {
        expect(action).not.toBeNull();
        expect(
          isAllowedAdminOrderStatusTransition(status, action!.nextStatus),
        ).toBe(true);
      } else {
        expect(action).toBeNull();
      }
    }

    expect(getAdminOrderStatusAction("processing")).toMatchObject({
      nextStatus: "shipped",
      label: "Mark as shipped",
    });
    expect(getAdminOrderStatusAction("shipped")).toMatchObject({
      nextStatus: "delivered",
      label: "Mark as delivered",
    });
  });

  test("provides status guidance for every fulfillment state", () => {
    const statuses: OrderStatus[] = [
      "pending",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    for (const status of statuses) {
      expect(getAdminOrderStatusNote(status).length).toBeGreaterThan(0);
    }
  });
});
