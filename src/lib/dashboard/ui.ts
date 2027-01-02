import { isDateRangeOrdered, isValidDateOnly } from "@/lib/dashboard/rules";

export type DashboardPeriodParams = {
  from: string;
  to: string;
};

export type DashboardDateRange = {
  from: Date | undefined;
  to?: Date | undefined;
};

type SearchParamReader = {
  get(name: string): string | null;
};

function normalizeDateParam(value: string | null): string {
  const trimmed = (value ?? "").trim();

  return isValidDateOnly(trimmed) ? trimmed : "";
}

export function parseDashboardPeriodParams(
  searchParams: SearchParamReader,
): DashboardPeriodParams {
  return {
    from: normalizeDateParam(searchParams.get("from")),
    to: normalizeDateParam(searchParams.get("to")),
  };
}

export function buildDashboardQuery(period: DashboardPeriodParams): string {
  const query = new URLSearchParams();

  if (period.from) {
    query.set("from", period.from);
  }

  if (period.to) {
    query.set("to", period.to);
  }

  return query.toString();
}

export function isValidDashboardPeriod(period: DashboardPeriodParams): boolean {
  return isDateRangeOrdered(period.from, period.to);
}

function parseDashboardDateOnly(value: string): Date | undefined {
  if (!isValidDateOnly(value)) {
    return undefined;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(1970, 0, 1, 0, 0, 0, 0);
  date.setFullYear(year, month - 1, day);

  return date;
}

function formatDashboardDateOnly(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function dashboardPeriodToDateRange(
  period: DashboardPeriodParams,
): DashboardDateRange {
  return {
    from: period.from ? parseDashboardDateOnly(period.from) : undefined,
    to: period.to ? parseDashboardDateOnly(period.to) : undefined,
  };
}

export function dashboardDateRangeToPeriod(
  range: DashboardDateRange | undefined,
): DashboardPeriodParams {
  return {
    from: range?.from ? formatDashboardDateOnly(range.from) : "",
    to: range?.to ? formatDashboardDateOnly(range.to) : "",
  };
}

const dateOnlyFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function formatDateOnly(value: string): string {
  return dateOnlyFormatter.format(new Date(`${value}T00:00:00.000Z`));
}

export function getDashboardPeriodLabel(period: DashboardPeriodParams): string {
  if (period.from && period.to) {
    return `${formatDateOnly(period.from)} – ${formatDateOnly(period.to)}`;
  }

  if (period.from) {
    return `From ${formatDateOnly(period.from)}`;
  }

  if (period.to) {
    return `Through ${formatDateOnly(period.to)}`;
  }

  return "All time";
}
