import { getCurrency, getCurrencyMeta } from "./currency";
import type { Product } from "./types";

export function formatMoney(amount: number): string {
  const meta = getCurrencyMeta(getCurrency());
  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    minimumFractionDigits: 2,
  }).format(amount);
}

/** Precio de cobro + ahorro respecto al precio normal. */
export function productDeal(product: Product) {
  const sale = product.price;
  const normal = product.priceNormal;
  const hasSavings =
    typeof normal === "number" && !Number.isNaN(normal) && normal > sale;
  const savings = hasSavings ? normal - sale : 0;
  return { sale, normal, hasSavings, savings };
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
