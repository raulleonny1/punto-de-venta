export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(ts: number): string {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(ts));
}

export function rowLabel(index: number): string {
  return String.fromCharCode(65 + index);
}

export function seatIdFrom(row: string, number: number): string {
  return `${row}${number}`;
}
