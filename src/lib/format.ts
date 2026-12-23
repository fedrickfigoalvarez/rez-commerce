const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatIdr(amount: number): string {
  return idrFormatter.format(amount);
}

export function formatDateTime(value: string): string {
  return dateFormatter.format(new Date(value));
}
