"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatDateTime, formatMoney } from "@/lib/format";
import { listSales } from "@/lib/sales";
import type { Sale } from "@/lib/types";

export default function SalesPage() {
  const { profile, isAdmin } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    void listSales(isAdmin ? undefined : { cashierId: profile.uid })
      .then(setSales)
      .catch(() => setSales([]))
      .finally(() => setLoading(false));
  }, [profile, isAdmin]);

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Movimientos
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">Ventas</h1>
      </header>

      {loading ? (
        <p className="text-ink-muted">Cargando…</p>
      ) : (
        <ul className="animate-rise space-y-3">
          {sales.map((sale) => (
            <li
              key={sale.id}
              className="rounded-3xl border border-line bg-bg-elevated p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold tracking-wider text-accent">
                    {sale.ticketCode}
                    {sale.status === "pending" ? " · Pendiente" : ""}
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    {sale.type === "ticket"
                      ? "Boletos"
                      : sale.type === "mixed"
                        ? "Mixta"
                        : "Productos"}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {formatDateTime(sale.createdAt)}
                    {sale.sellerName ? ` · ${sale.sellerName}` : ""}
                    {sale.cashierName ? ` · caja ${sale.cashierName}` : ""}
                  </p>
                  <p className="mt-2 text-sm text-ink-muted">
                    {sale.items.map((i) => `${i.qty}× ${i.name}`).join(" · ")}
                  </p>
                </div>
                <p className="font-display text-xl text-accent">
                  {formatMoney(sale.total)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!loading && sales.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          Aún no hay ventas.
        </p>
      ) : null}
    </div>
  );
}
