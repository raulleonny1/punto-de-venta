import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDb } from "./firebase";

export type AppCurrency = "USD" | "EUR" | "MXN";

export const CURRENCY_OPTIONS: Array<{
  code: AppCurrency;
  label: string;
  symbol: string;
  locale: string;
}> = [
  { code: "USD", label: "Dólar ($)", symbol: "$", locale: "en-US" },
  { code: "EUR", label: "Euro (€)", symbol: "€", locale: "es-ES" },
  { code: "MXN", label: "Peso (MX$)", symbol: "MX$", locale: "es-MX" },
];

const STORAGE_KEY = "ptv-currency";
const DEFAULT_CURRENCY: AppCurrency = "USD";

let activeCurrency: AppCurrency = DEFAULT_CURRENCY;
const listeners = new Set<() => void>();

function isAppCurrency(value: unknown): value is AppCurrency {
  return value === "USD" || value === "EUR" || value === "MXN";
}

export function getCurrency(): AppCurrency {
  return activeCurrency;
}

export function getCurrencyMeta(code: AppCurrency = activeCurrency) {
  return (
    CURRENCY_OPTIONS.find((c) => c.code === code) ?? CURRENCY_OPTIONS[0]
  );
}

export function subscribeCurrency(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyCurrency() {
  listeners.forEach((l) => l());
}

export function setCurrencyLocal(code: AppCurrency) {
  activeCurrency = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // ignore
  }
  notifyCurrency();
}

/** Carga moneda desde localStorage y Firestore (settings/app). */
export async function loadCurrencySetting(): Promise<AppCurrency> {
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (isAppCurrency(cached)) {
      activeCurrency = cached;
      notifyCurrency();
    }
  } catch {
    // ignore
  }

  try {
    const snap = await getDoc(doc(getDb(), "settings", "app"));
    const code = snap.exists() ? snap.data()?.currency : null;
    if (isAppCurrency(code)) {
      setCurrencyLocal(code);
      return code;
    }
  } catch {
    // sin permiso o sin red: usa cache/local
  }

  return activeCurrency;
}

export async function saveCurrencySetting(code: AppCurrency): Promise<void> {
  setCurrencyLocal(code);
  await setDoc(
    doc(getDb(), "settings", "app"),
    { currency: code, updatedAt: Date.now() },
    { merge: true },
  );
}
