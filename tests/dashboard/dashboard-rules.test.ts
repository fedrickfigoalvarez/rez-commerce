import { describe, expect, test } from "bun:test";
import {
  isDateRangeOrdered,
  isValidDateOnly,
} from "@/lib/dashboard/rules";
import { dashboardQuerySchema } from "@/lib/dashboard/schemas";
import {
  buildDashboardQuery,
  dashboardDateRangeToPeriod,
  dashboardPeriodToDateRange,
  getDashboardPeriodLabel,
  isValidDashboardPeriod,
  parseDashboardPeriodParams,
} from "@/lib/dashboard/ui";

describe("dashboard date rules", () => {
  test("accepts only real YYYY-MM-DD calendar dates", () => {
    expect(isValidDateOnly("2026-12-30")).toBe(true);
    expect(isValidDateOnly("2024-02-29")).toBe(true);
    expect(isValidDateOnly("0099-02-28")).toBe(true);
    expect(isValidDateOnly("0000-01-01")).toBe(false);
    expect(isValidDateOnly("2026-02-29")).toBe(false);
    expect(isValidDateOnly("2026-13-01")).toBe(false);
    expect(isValidDateOnly("30-12-2026")).toBe(false);
    expect(isValidDateOnly("2026-12-30T00:00:00Z")).toBe(false);
  });

  test("checks date range ordering", () => {
    expect(isDateRangeOrdered("2026-12-01", "2026-12-31")).toBe(true);
    expect(isDateRangeOrdered("2026-12-31", "2026-12-31")).toBe(true);
    expect(isDateRangeOrdered("", "2026-12-31")).toBe(true);
    expect(isDateRangeOrdered("2026-12-31", "2026-12-01")).toBe(false);
  });
});

describe("dashboardQuerySchema", () => {
  test("accepts optional valid dates and ignores unknown query params", () => {
    expect(
      dashboardQuerySchema.parse({
        from: " 2026-12-01 ",
        to: "2026-12-31",
        ignored: "value",
      }),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  test("rejects invalid dates and reversed ranges", () => {
    expect(
      dashboardQuerySchema.safeParse({ from: "2026-02-30" }).success,
    ).toBe(false);
    expect(dashboardQuerySchema.safeParse({ from: "" }).success).toBe(false);

    const reversed = dashboardQuerySchema.safeParse({
      from: "2026-12-31",
      to: "2026-12-01",
    });

    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.error.issues[0]?.path).toEqual(["to"]);
    }
  });
});

describe("dashboard UI helpers", () => {
  test("parses valid period params and drops invalid values", () => {
    expect(
      parseDashboardPeriodParams(
        new URLSearchParams("from=2026-12-01&to=2026-12-31"),
      ),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });

    expect(
      parseDashboardPeriodParams(
        new URLSearchParams("from=bad&to=2026-02-30"),
      ),
    ).toEqual({
      from: "",
      to: "",
    });
  });

  test("builds query strings with only active dates", () => {
    expect(
      buildDashboardQuery({ from: "2026-12-01", to: "2026-12-31" }),
    ).toBe("from=2026-12-01&to=2026-12-31");
    expect(buildDashboardQuery({ from: "", to: "2026-12-31" })).toBe(
      "to=2026-12-31",
    );
    expect(buildDashboardQuery({ from: "", to: "" })).toBe("");
  });

  test("converts period params to local date ranges and back", () => {
    const range = dashboardPeriodToDateRange({
      from: "2026-12-01",
      to: "2026-12-31",
    });

    expect(range.from?.getFullYear()).toBe(2026);
    expect(range.from?.getMonth()).toBe(11);
    expect(range.from?.getDate()).toBe(1);
    expect(dashboardDateRangeToPeriod(range)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(
      dashboardDateRangeToPeriod(
        dashboardPeriodToDateRange({ from: "2026-12-01", to: "" }),
      ),
    ).toEqual({
      from: "2026-12-01",
      to: "",
    });
    expect(
      dashboardDateRangeToPeriod(
        dashboardPeriodToDateRange({ from: "", to: "2026-12-31" }),
      ),
    ).toEqual({
      from: "",
      to: "2026-12-31",
    });
    expect(
      dashboardPeriodToDateRange({ from: "2026-02-30", to: "invalid" }),
    ).toEqual({
      from: undefined,
      to: undefined,
    });
    expect(dashboardDateRangeToPeriod(undefined)).toEqual({
      from: "",
      to: "",
    });
    expect(
      dashboardDateRangeToPeriod(
        dashboardPeriodToDateRange({ from: "0099-02-28", to: "" }),
      ),
    ).toEqual({
      from: "0099-02-28",
      to: "",
    });
  });

  test("validates periods and formats readable labels", () => {
    expect(
      isValidDashboardPeriod({ from: "2026-12-31", to: "2026-12-01" }),
    ).toBe(false);
    expect(
      isValidDashboardPeriod({ from: "2026-12-01", to: "2026-12-31" }),
    ).toBe(true);
    expect(getDashboardPeriodLabel({ from: "", to: "" })).toBe("All time");
    expect(
      getDashboardPeriodLabel({ from: "2026-12-01", to: "" }),
    ).toContain("From");
    expect(
      getDashboardPeriodLabel({ from: "", to: "2026-12-31" }),
    ).toContain("Through");
    expect(
      getDashboardPeriodLabel({ from: "2026-12-01", to: "2026-12-31" }),
    ).toContain("–");
  });
});
