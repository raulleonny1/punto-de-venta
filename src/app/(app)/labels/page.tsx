"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LabelBarcode } from "@/components/LabelBarcode";
import { useAuth } from "@/context/AuthContext";
import { formatMoney, productDeal } from "@/lib/format";
import { loadLabelQueue, saveLabelQueue } from "@/lib/labelQueue";
import { listProducts } from "@/lib/products";
import type { Product } from "@/lib/types";
import "./labels-print.css";

/** Medidas del adhesivo: 105 × 37 mm, 2 columnas en A4. No cambiar. */
const COLS = 2;
const ROWS = 8;
const PER_SHEET = COLS * ROWS;

function productCode(p: Product): string {
  return p.barcode || p.sku || "";
}

export default function LabelsPage() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [queue, setQueue] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipFirstSave = useRef(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [items, saved] = await Promise.all([
          listProducts(true),
          loadLabelQueue().catch(() => ({})),
        ]);
        if (cancelled) return;
        setProducts(items);
        setQueue(saved);
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: Record<string, number>) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveState("saving");
    saveTimer.current = setTimeout(() => {
      void saveLabelQueue(next)
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("error"));
    }, 400);
  }, []);

  function updateQueue(updater: (prev: Record<string, number>) => Record<string, number>) {
    setQueue((prev) => {
      const next = updater(prev);
      if (!skipFirstSave.current) persist(next);
      return next;
    });
  }

  useEffect(() => {
    if (!loading) {
      // Evita sobrescribir Firestore al cargar
      skipFirstSave.current = false;
    }
  }, [loading]);

  const queuedCount = useMemo(
    () => Object.values(queue).reduce((sum, n) => sum + (n > 0 ? 1 : 0), 0),
    [queue],
  );

  const labels = useMemo(() => {
    const list: Product[] = [];
    for (const p of products) {
      const qty = queue[p.id] ?? 0;
      if (qty <= 0) continue;
      if (!productCode(p)) continue;
      for (let i = 0; i < qty; i++) list.push(p);
    }
    return list;
  }, [products, queue]);

  const sheets = useMemo(() => {
    const pages: (Product | null)[][] = [];
    for (let i = 0; i < labels.length; i += PER_SHEET) {
      const chunk: (Product | null)[] = labels.slice(i, i + PER_SHEET);
      while (chunk.length < PER_SHEET) chunk.push(null);
      pages.push(chunk);
    }
    if (pages.length === 0) {
      pages.push(Array.from({ length: PER_SHEET }, () => null));
    }
    return pages;
  }, [labels]);

  function setQty(id: string, qty: number) {
    updateQueue((prev) => {
      const next = { ...prev };
      const value = Math.max(0, Math.min(99, qty));
      if (value <= 0) delete next[id];
      else next[id] = value;
      return next;
    });
  }

  function toggleProduct(p: Product) {
    if (!productCode(p)) return;
    const current = queue[p.id] ?? 0;
    setQty(p.id, current > 0 ? 0 : 1);
  }

  function clearQueue() {
    if (!confirm("¿Vaciar la cola de impresión guardada?")) return;
    updateQueue(() => ({}));
  }

  function printQueue() {
    if (labels.length === 0) return;
    const productCount = new Set(labels.map((l) => l.id)).size;
    if (
      !confirm(
        `Se imprimirán ${labels.length} etiqueta(s) de ${productCount} producto(s) de tu cola guardada.\n\n¿Continuar?`,
      )
    ) {
      return;
    }
    window.print();
  }

  if (!isAdmin) {
    return (
      <p className="px-5 pt-10 text-sm text-ink-muted">
        Solo administradores pueden imprimir etiquetas.
      </p>
    );
  }

  const saveLabel =
    saveState === "saving"
      ? "Guardando cola…"
      : saveState === "saved"
        ? "Cola guardada"
        : saveState === "error"
          ? "No se pudo guardar. Revisa reglas Firebase (settings)."
          : queuedCount > 0
            ? `${queuedCount} en cola`
            : "Elige productos para la cola";

  return (
    <div className="labels-app">
      <div className="no-print px-5 pt-8 pb-6">
        <header className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Adhesivos A4
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Imprimir</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Marca qué imprimir. Se guarda solo. Luego vuelve y pulsa Imprimir.
          </p>
          <p
            className={`mt-2 rounded-2xl px-3 py-2 text-sm font-medium ${
              saveState === "error"
                ? "bg-accent-soft text-accent"
                : "bg-bg-elevated text-ink-muted"
            }`}
          >
            {saveLabel}
          </p>
        </header>

        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={printQueue}
            disabled={labels.length === 0}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            Imprimir cola ({labels.length})
          </button>
          <button
            type="button"
            onClick={clearQueue}
            disabled={queuedCount === 0}
            className="rounded-xl bg-bg-elevated px-3 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Vaciar cola
          </button>
        </div>

        {loading ? (
          <p className="text-ink-muted">Cargando productos…</p>
        ) : products.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No hay productos. Agrégalos en Catálogo.
          </p>
        ) : (
          <ul className="space-y-2">
            {products.map((p) => {
              const code = productCode(p);
              const qty = queue[p.id] ?? 0;
              const inQueue = qty > 0;
              const disabled = !code;
              return (
                <li
                  key={p.id}
                  className={`rounded-2xl border px-4 py-3 ${
                    inQueue
                      ? "border-accent bg-accent-soft/40"
                      : "border-line bg-bg-elevated"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleProduct(p)}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold disabled:opacity-40 ${
                        inQueue
                          ? "border-accent bg-accent text-white"
                          : "border-line bg-bg text-transparent"
                      }`}
                      aria-label={inQueue ? "Quitar de cola" : "Añadir a cola"}
                    >
                      ✓
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{p.name}</p>
                      <p className="text-xs text-ink-muted">
                        {code
                          ? `${code} · ${formatMoney(p.price)}`
                          : "Sin código/SKU — no se puede imprimir"}
                        {productDeal(p).hasSavings
                          ? ` (normal ${formatMoney(productDeal(p).normal!)})`
                          : ""}
                      </p>
                    </div>
                    {inQueue ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="h-9 w-9 rounded-lg bg-bg text-lg font-bold"
                          onClick={() => setQty(p.id, qty - 1)}
                        >
                          −
                        </button>
                        <span className="w-6 text-center font-semibold">{qty}</span>
                        <button
                          type="button"
                          className="h-9 w-9 rounded-lg bg-bg text-lg font-bold"
                          onClick={() => setQty(p.id, qty + 1)}
                        >
                          +
                        </button>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="print-only">
        {sheets.map((sheet, pageIndex) => (
          <section key={pageIndex} className="label-sheet">
            {sheet.map((product, i) => (
              <article key={`${pageIndex}-${i}`} className="label-cell">
                {product ? (
                  <div className="label-inner">
                    <p className="label-name">{product.name}</p>
                    {(() => {
                      const deal = productDeal(product);
                      return (
                        <div className="label-prices">
                          <p className="label-price">
                            {formatMoney(deal.sale)}
                          </p>
                          {deal.hasSavings ? (
                            <p className="label-price-normal">
                              {formatMoney(deal.normal!)}
                            </p>
                          ) : null}
                          {deal.hasSavings ? (
                            <p className="label-savings">
                              Ahorras {formatMoney(deal.savings)}
                            </p>
                          ) : null}
                        </div>
                      );
                    })()}
                    <div className="label-code-wrap">
                      <LabelBarcode value={productCode(product)} />
                      <p className="label-code-text">{productCode(product)}</p>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
