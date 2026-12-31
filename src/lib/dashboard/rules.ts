export const LOW_STOCK_THRESHOLD = 5;
export const LOW_STOCK_LIST_LIMIT = 10;
export const RECENT_ORDER_LIMIT = 5;

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  if (year < 1) {
    return false;
  }

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isDateRangeOrdered(from: string, to: string): boolean {
  return !from || !to || from <= to;
}
