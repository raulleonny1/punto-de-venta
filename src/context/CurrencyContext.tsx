"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  CURRENCY_OPTIONS,
  getCurrency,
  loadCurrencySetting,
  saveCurrencySetting,
  subscribeCurrency,
  type AppCurrency,
} from "@/lib/currency";

type CurrencyContextValue = {
  currency: AppCurrency;
  options: typeof CURRENCY_OPTIONS;
  setCurrency: (code: AppCurrency) => Promise<void>;
  loading: boolean;
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<AppCurrency>(getCurrency());
  const [loading, setLoading] = useState(true);
  const [, bump] = useState(0);

  useEffect(() => {
    const unsub = subscribeCurrency(() => {
      setCurrencyState(getCurrency());
      bump((n) => n + 1);
    });
    void loadCurrencySetting()
      .then((code) => setCurrencyState(code))
      .finally(() => setLoading(false));
    return unsub;
  }, []);

  const setCurrency = useCallback(async (code: AppCurrency) => {
    await saveCurrencySetting(code);
  }, []);

  const value = useMemo(
    () => ({
      currency,
      options: CURRENCY_OPTIONS,
      setCurrency,
      loading,
    }),
    [currency, setCurrency, loading],
  );

  return (
    <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency debe usarse dentro de CurrencyProvider");
  return ctx;
}
