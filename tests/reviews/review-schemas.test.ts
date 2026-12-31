import { describe, expect, test } from "bun:test";
import {
  adminReviewListQuerySchema,
  createReviewSchema,
  updateReviewModerationSchema,
} from "@/lib/reviews/schemas";

describe("createReviewSchema", () => {
  test("trims content and strips unknown fields", () => {
    expect(
      createReviewSchema.parse({
        rating: 5,
        content: "  Great fabric and fit  ",
        userId: "attacker-user",
        productId: "attacker-product",
        status: "hidden",
      }),
    ).toEqual({
      rating: 5,
      content: "Great fabric and fit",
    });
  });

  test.each([
    [{ rating: 0, content: "Great fabric and fit" }, "rating"],
    [{ rating: 6, content: "Great fabric and fit" }, "rating"],
    [{ rating: 4.5, content: "Great fabric and fit" }, "rating"],
    [{ rating: "5", content: "Great fabric and fit" }, "rating"],
    [{ content: "Great fabric and fit" }, "rating"],
    [{ rating: 5 }, "content"],
    [{ rating: 5, content: "123456789" }, "content"],
    [{ rating: 5, content: "a".repeat(1001) }, "content"],
    [{ rating: 5, content: "   short   " }, "content"],
  ])("rejects invalid input %j", (input, field) => {
    const result = createReviewSchema.safeParse(input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.path[0] === field),
      ).toBe(true);
    }
  });
});

describe("adminReviewListQuerySchema", () => {
  test("applies pagination defaults and trims the search query", () => {
    expect(
      adminReviewListQuerySchema.parse({
        q: "  linen shirt  ",
        status: "hidden",
      }),
    ).toEqual({
      page: 1,
      limit: 20,
      q: "linen shirt",
      status: "hidden",
    });
  });

  test("rejects invalid filters and pagination", () => {
    expect(
      adminReviewListQuerySchema.safeParse({ status: "deleted" }).success,
    ).toBe(false);
    expect(adminReviewListQuerySchema.safeParse({ limit: 101 }).success).toBe(
      false,
    );
    expect(
      adminReviewListQuerySchema.safeParse({ q: "a".repeat(101) }).success,
    ).toBe(false);
  });
});

describe("updateReviewModerationSchema", () => {
  test("accepts published and hidden statuses", () => {
    expect(
      updateReviewModerationSchema.parse({ status: "published" }),
    ).toEqual({ status: "published" });
    expect(updateReviewModerationSchema.parse({ status: "hidden" })).toEqual({
      status: "hidden",
    });
  });

  test("rejects unsupported statuses", () => {
    expect(
      updateReviewModerationSchema.safeParse({ status: "deleted" }).success,
    ).toBe(false);
    expect(updateReviewModerationSchema.safeParse({}).success).toBe(false);
  });
});
