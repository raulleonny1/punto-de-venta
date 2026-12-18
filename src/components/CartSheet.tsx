"use client";

import { useState } from "react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { formatMoney } from "@/lib/format";
import { createPendingSale, createSale } from "@/lib/sales";
import type { PaymentMethod } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onSold?: (saleId: string) => void;
  onSentToCashier?: (ticketCode: string) => void;
};

export function CartSheet({ open, onClose, onSold, onSentToCashier }: Props) {
  const { items, total, setQty, remove, clear, itemKey } = useCart();
  const { profile, canCharge, isSeller } = useAuth();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function checkout() {
    if (!profile || items.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (isSeller && !canCharge) {
        const { ticketCode } = await createPendingSale({
          items,
          sellerId: profile.uid,
          sellerName: profile.name,
        });
        clear();
        onClose();
        onSentToCashier?.(ticketCode);
        return;
      }

      const saleId = await createSale({
        items,
        paymentMethod: method,
        cashierId: profile.uid,
        cashierName: profile.name,
      });
      clear();
      onClose();
      onSold?.(saleId);
    } catch {
      setError(
        isSeller
          ? "No se pudo enviar a caja. Revisa conexión."
          : "No se pudo completar la venta. Revisa conexión y asientos.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 md:items-center md:p-6">
      <div className="shell-panel animate-rise flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-bg-elevated shadow-2xl md:max-h-[80dvh] md:rounded-3xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
              Carrito
            </p>
            <h2 className="font-display text-2xl text-ink">
              {isSeller && !canCharge ? "Enviar a caja" : "Cobrar"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm font-semibold text-ink-muted"
          >
            Cerrar
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <p className="py-8 text-center text-ink-muted">El carrito está vacío</p>
          ) : (
            items.map((item) => {
              const key = itemKey(item);
              return (
                <div
                  key={key}
                  className="flex items-start justify-between gap-3 border-b border-line/70 pb-3"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {item.kind === "ticket"
                        ? `${item.eventTitle} · ${item.label}`
                        : item.name}
                    </p>
                    <p className="text-sm text-ink-muted">
                      {formatMoney(item.price)}
                      {item.kind === "product" && item.code
                        ? ` · ${item.code}`
                        : ""}
                    </p>
                    {item.kind === "product" ? (
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          className="h-10 w-10 rounded-lg bg-bg text-lg font-bold md:h-11 md:w-11"
                          onClick={() => setQty(key, item.qty - 1)}
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-semibold md:text-lg">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          className="h-10 w-10 rounded-lg bg-bg text-lg font-bold md:h-11 md:w-11"
                          onClick={() => setQty(key, item.qty + 1)}
                        >
                          +
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {formatMoney(item.price * item.qty)}
                    </p>
                    <button
                      type="button"
                      onClick={() => remove(key)}
                      className="mt-2 text-xs font-semibold text-accent"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-3 border-t border-line px-5 py-4">
          {canCharge ? (
            <div className="grid grid-cols-3 gap-2">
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
                  className={`rounded-xl px-2 py-3 text-sm font-semibold ${
                    method === value
                      ? "bg-accent text-white"
                      : "bg-bg text-ink-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              Se generará un código para que caja cobre este pedido.
            </p>
          )}

          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Total</span>
            <span className="font-display text-3xl text-ink">
              {formatMoney(total)}
            </span>
          </div>

          {error ? <p className="text-sm text-accent">{error}</p> : null}

          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={() => void checkout()}
            className="w-full rounded-2xl bg-accent py-4 text-base font-bold text-white disabled:opacity-50"
          >
            {busy
              ? "Procesando…"
              : isSeller && !canCharge
                ? "Enviar a caja"
                : "Confirmar venta"}
          </button>
        </div>
      </div>
    </div>
  );
}
