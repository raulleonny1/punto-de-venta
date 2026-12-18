"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LabelBarcode } from "@/components/LabelBarcode";
import { useAuth } from "@/context/AuthContext";
import { formatMoney, productDeal } from "@/lib/format";
import {
  loadLabelQueue,
  loadPrintedIds,
  markPrinted,
  saveLabelQueue,
} from "@/lib/labelQueue";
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
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [printedIds, setPrintedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipFirstSave = useRef(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [items, queue, printed] = await Promise.all([
          listProducts(true),
          loadLabelQueue().catch(() => [] as string[]),
          loadPrintedIds().catch(() => [] as string[]),
        ]);
        if (cancelled) return;
        setProducts(items);
        setQueueIds(queue);
        setPrintedIds(printed);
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

  const persistQueue = useCallback((ids: string[]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveState("saving");
    saveTimer.current = setTimeout(() => {
      void saveLabelQueue(ids)
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("error"));
    }, 350);
  }, []);

  function updateQueue(updater: (prev: string[]) => string[]) {
    setQueueIds((prev) => {
      const next = updater(prev);
      if (!skipFirstSave.current) persistQueue(next);
      return next;
    });
  }

  useEffect(() => {
    if (!loading) skipFirstSave.current = false;
  }, [loading]);

  const byId = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const printedSet = useMemo(() => new Set(printedIds), [printedIds]);
  const queueSet = useMemo(() => new Set(queueIds), [queueIds]);

  /** Solo productos aún no elegidos ni impresos. */
  const available = useMemo(
    () =>
      products.filter(
        (p) =>
          Boolean(productCode(p)) &&
          !printedSet.has(p.id) &&
          !queueSet.has(p.id),
      ),
    [products, printedSet, queueSet],
  );

  const queuedProducts = useMemo(() => {
    const list: Product[] = [];
    for (const id of queueIds) {
      const p = byId.get(id);
      if (p && productCode(p)) list.push(p);
    }
    return list;
  }, [queueIds, byId]);

  const labels = queuedProducts;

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

  function selectProduct(id: string) {
    updateQueue((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  function removeFromQueue(id: string) {
    updateQueue((prev) => prev.filter((x) => x !== id));
  }

  function clearQueue() {
    if (!confirm("¿Quitar todos de la cola?")) return;
    updateQueue(() => []);
  }

  async function printQueue() {
    if (labels.length === 0) return;
    if (
      !confirm(
        `Se imprimirán ${labels.length} etiqueta(s).\n\nDespués desaparecerán de Imprimir.\n\n¿Continuar?`,
      )
    ) {
      return;
    }

    const ids = labels.map((p) => p.id);
    window.print();

    try {
      await markPrinted(ids);
      setPrintedIds((prev) => Array.from(new Set([...prev, ...ids])));
      setQueueIds([]);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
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
      ? "Guardando…"
      : saveState === "saved"
        ? "Guardado"
        : saveState === "error"
          ? "No se pudo guardar. Publica firestore.rules (settings)."
          : queueIds.length > 0
            ? `${queueIds.length} en cola`
            : "Selecciona productos";

  return (
    <div className="labels-app">
      <div className="no-print px-5 pt-8 pb-6">
        <header className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Adhesivos A4
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Imprimir</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Solo selección. Al elegirlos salen de la lista. Al imprimir, no
            vuelven a aparecer aquí.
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

        {queuedProducts.length > 0 ? (
          <section className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl text-ink">
                Cola ({queuedProducts.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void printQueue()}
                  className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white"
                >
                  Imprimir cola
                </button>
                <button
                  type="button"
                  onClick={clearQueue}
                  className="rounded-xl bg-bg-elevated px-3 py-2 text-sm font-semibold"
                >
                  Vaciar cola
                </button>
              </div>
            </div>
            <ul className="space-y-2">
              {queuedProducts.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-accent bg-accent-soft/40 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{p.name}</p>
                    <p className="text-xs text-ink-muted">
                      {productCode(p)} · {formatMoney(p.price)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(p.id)}
                    className="shrink-0 rounded-xl bg-bg px-3 py-2 text-xs font-bold text-ink-muted"
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <h2 className="mb-3 font-display text-2xl text-ink">
            Elegir ({available.length})
          </h2>
          {loading ? (
            <p className="text-ink-muted">Cargando productos…</p>
          ) : available.length === 0 ? (
            <p className="py-6 text-sm text-ink-muted">
              No hay productos pendientes. Los elegidos o ya impresos no se
              muestran aquí.
            </p>
          ) : (
            <ul className="space-y-2">
              {available.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => selectProduct(p.id)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-line bg-bg-elevated px-4 py-3 text-left active:scale-[0.99]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-bg text-xs font-bold text-transparent">
                      ✓
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">
                        {p.name}
                      </span>
                      <span className="block text-xs text-ink-muted">
                        {productCode(p)} · {formatMoney(p.price)}
                        {productDeal(p).hasSavings
                          ? ` (normal ${formatMoney(productDeal(p).normal!)})`
                          : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-bold uppercase tracking-wide text-accent">
                      Elegir
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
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
