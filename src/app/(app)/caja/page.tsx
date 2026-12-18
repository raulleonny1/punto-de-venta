"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { useAuth } from "@/context/AuthContext";
import { formatDateTime, formatMoney, productDeal } from "@/lib/format";
import { findProductByCode } from "@/lib/products";
import {
  findSaleByTicketCode,
  listPendingSales,
  payPendingSale,
} from "@/lib/sales";
import type { PaymentMethod, Sale } from "@/lib/types";

export default function CajaPage() {
  const { profile, canCharge, isSeller } = useAuth();
  const [pending, setPending] = useState<Sale[]>([]);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [selected, setSelected] = useState<Sale | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const list = await listPendingSales();
      setPending(list);
    } catch {
      setPending([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => void refresh(), 8000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const lookup = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value) return;
      setMessage(null);

      try {
        const sale = await findSaleByTicketCode(value);
        if (sale) {
          if (sale.status === "pending") {
            setSelected(sale);
            setCode("");
            return;
          }
          setMessage(
            `Ticket ${sale.ticketCode} ya cobrado · ${formatMoney(sale.total)}`,
          );
          setCode("");
          return;
        }

        const product = await findProductByCode(value);
        if (product) {
          const deal = productDeal(product);
          setMessage(
            `${product.name} · ${formatMoney(deal.sale)}${
              deal.hasSavings ? ` (antes ${formatMoney(deal.normal!)})` : ""
            } · stock ${product.stock}`,
          );
          setCode("");
          return;
        }

        setMessage("No se encontró ticket ni producto con ese código.");
      } catch {
        setMessage("Error al buscar. Revisa Firebase.");
      }
    },
    [],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void lookup(code);
  }

  async function charge() {
    if (!selected || !profile || !canCharge) return;
    setBusy(true);
    try {
      await payPendingSale({
        saleId: selected.id,
        paymentMethod: method,
        cashierId: profile.uid,
        cashierName: profile.name,
      });
      setSelected(null);
      setMessage(`Cobrado ticket ${selected.ticketCode}`);
      await refresh();
    } catch {
      setMessage("No se pudo cobrar. ¿Ya estaba pagado?");
    } finally {
      setBusy(false);
    }
  }

  if (isSeller && !canCharge) {
    return (
      <div className="px-5 pt-8">
        <h1 className="font-display text-4xl text-ink">Caja</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Como vendedor, envía pedidos desde <strong>Vender</strong>. El cajero
          los cobra aquí con el código del ticket.
        </p>
      </div>
    );
  }

  if (!canCharge) {
    return (
      <p className="px-5 pt-10 text-sm text-ink-muted">
        Solo cajeros y admin pueden usar caja.
      </p>
    );
  }

  return (
    <div className="px-5 pt-8">
      <header className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Cobros
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">Caja</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Ingresa el número de la venta del vendedor y saldrán los productos a
          cobrar.
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className="mb-4 rounded-3xl border border-line bg-bg-elevated p-3"
      >
        <label className="mb-2 block px-1 text-xs font-bold uppercase tracking-wider text-ink-muted">
          Número de venta
        </label>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            placeholder="Ej. 482917"
            className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 py-3.5 font-mono text-lg tracking-wider outline-none ring-accent focus:ring-2 md:py-4 md:text-xl"
          />
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="rounded-2xl bg-ink px-4 font-semibold text-white"
          >
            Cam
          </button>
          <button
            type="submit"
            className="rounded-2xl bg-accent px-4 font-semibold text-white"
          >
            Buscar
          </button>
        </div>
        {message ? (
          <p className="mt-2 px-1 text-sm font-medium text-accent">{message}</p>
        ) : null}
      </form>

      <div className="mb-3 flex items-end justify-between">
        <h2 className="font-display text-2xl text-ink">Pendientes</h2>
        <button
          type="button"
          onClick={() => void refresh()}
          className="text-xs font-bold uppercase tracking-wider text-ink-muted"
        >
          Actualizar
        </button>
      </div>

      {loading ? (
        <p className="text-ink-muted">Cargando…</p>
      ) : pending.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-muted">
          No hay pedidos pendientes de vendedores.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {pending.map((sale) => (
            <li key={sale.id}>
              <button
                type="button"
                onClick={() => setSelected(sale)}
                className="w-full rounded-3xl border border-line bg-bg-elevated p-4 text-left active:scale-[0.99] md:min-h-[8.5rem] md:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-lg font-bold tracking-wider text-accent">
                      {sale.ticketCode}
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">
                      {sale.sellerName ?? "Vendedor"} ·{" "}
                      {formatDateTime(sale.createdAt)}
                    </p>
                    <p className="mt-2 text-sm text-ink">
                      {sale.items
                        .map((i) => `${i.qty}× ${i.name}`)
                        .join(" · ")}
                    </p>
                  </div>
                  <p className="font-display text-xl text-ink">
                    {formatMoney(sale.total)}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 md:items-center md:p-6">
          <div className="shell-fixed w-full rounded-t-3xl bg-bg-elevated p-5 shadow-2xl md:max-w-[560px] md:rounded-3xl md:p-6">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Venta a cobrar
                </p>
                <p className="font-mono text-2xl font-bold text-accent">
                  {selected.ticketCode}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  Vendedor: {selected.sellerName ?? "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-sm font-semibold text-ink-muted"
              >
                Cerrar
              </button>
            </div>

            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
              Productos
            </p>
            <ul className="mb-4 max-h-48 space-y-2 overflow-y-auto rounded-2xl bg-bg p-3">
              {selected.items.map((item, idx) => (
                <li
                  key={`${item.name}-${idx}`}
                  className="flex justify-between text-sm"
                >
                  <span>
                    {item.qty}× {item.name}
                  </span>
                  <span className="font-semibold">
                    {formatMoney(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mb-3 grid grid-cols-3 gap-2">
              {(
                [
                  ["cash", "Efectivo"],
                  ["card", "Tarjeta"],
                  ["transfer", "Transfer"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMethod(value)}
                  className={`rounded-xl py-3 text-sm font-semibold ${
                    method === value
                      ? "bg-accent text-white"
                      : "bg-bg text-ink-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mb-4 flex items-center justify-between">
              <span className="text-ink-muted">Total</span>
              <span className="font-display text-3xl">
                {formatMoney(selected.total)}
              </span>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void charge()}
              className="w-full rounded-2xl bg-accent py-4 font-bold text-white disabled:opacity-50"
            >
              {busy ? "Cobrando…" : "Cobrar ticket"}
            </button>
          </div>
        </div>
      ) : null}

      {scannerOpen ? (
        <BarcodeScanner
          onClose={() => setScannerOpen(false)}
          onScan={(value) => {
            setScannerOpen(false);
            void lookup(value);
          }}
        />
      ) : null}
    </div>
  );
}
