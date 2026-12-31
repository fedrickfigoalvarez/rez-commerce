import { isDateRangeOrdered, isValidDateOnly } from "@/lib/dashboard/rules";

export type DashboardPeriodParams = {
  from: string;
  to: string;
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
