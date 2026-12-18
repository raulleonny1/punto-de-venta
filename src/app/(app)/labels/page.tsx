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
import { productImageSrc } from "@/lib/productImages";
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

  const persistQueue = useCallback(async (ids: string[]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveState("saving");
    try {
      await saveLabelQueue(ids);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, []);

  function updateQueue(updater: (prev: string[]) => string[]) {
    setQueueIds((prev) => {
      const next = updater(prev);
      if (!skipFirstSave.current) void persistQueue(next);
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
    if (!confirm("¿Quitar todos de la cola guardada?")) return;
    updateQueue(() => []);
  }

  /** Confirma y guarda la cola para imprimir después (no abre la impresora). */
  async function saveForLaterPrint() {
    if (queueIds.length === 0) return;
    setSaveState("saving");
    try {
      await saveLabelQueue(queueIds);
      setSaveState("saved");
      alert(
        `Cola guardada con ${queueIds.length} producto(s).\n\nCuando quieras, vuelve a Imprimir y pulsa "Imprimir en papel".`,
      );
    } catch {
      setSaveState("error");
    }
  }

  /** Abre el diálogo de impresión; solo marca como hechos si confirmas. */
  async function printOnPaper() {
    if (labels.length === 0) return;
    if (
      !confirm(
        `Se abrirá la impresión de ${labels.length} etiqueta(s).\n\n¿Continuar?`,
      )
    ) {
      return;
    }

    window.print();

    if (
      !confirm(
        "¿Se imprimieron bien?\n\nSi dices OK, saldrán de la cola y ya no aparecerán en Elegir.",
      )
    ) {
      return;
    }

    const ids = labels.map((p) => p.id);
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
      ? "Guardando cola…"
      : saveState === "saved"
        ? `Cola guardada (${queueIds.length}). Puedes imprimir en papel cuando quieras.`
        : saveState === "error"
          ? "No se pudo guardar. Publica firestore.rules (settings)."
          : queueIds.length > 0
            ? `${queueIds.length} elegidos — pulsa Guardar para imprimir`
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
            1) Elige productos 2) Guarda la cola 3) Cuando quieras, Imprimir en
            papel.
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
                  onClick={() => void saveForLaterPrint()}
                  className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white"
                >
                  Guardar para imprimir
                </button>
                <button
                  type="button"
                  onClick={() => void printOnPaper()}
                  className="rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white"
                >
                  Imprimir en papel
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
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {queuedProducts.map((p) => (
                <li
                  key={p.id}
                  className="overflow-hidden rounded-2xl border border-accent bg-accent-soft/40"
                >
                  <ProductThumb product={p} />
                  <div className="flex items-start justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold text-ink">
                        {p.name}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {formatMoney(p.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(p.id)}
                      className="shrink-0 rounded-lg bg-bg px-2 py-1 text-[11px] font-bold text-ink-muted"
                    >
                      Quitar
                    </button>
                  </div>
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
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {available.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => selectProduct(p.id)}
                    className="w-full overflow-hidden rounded-2xl border border-line bg-bg-elevated text-left transition active:scale-[0.98]"
                  >
                    <ProductThumb product={p} />
                    <span className="block p-3">
                      <span className="line-clamp-2 text-sm font-semibold text-ink">
                        {p.name}
                      </span>
                      <span className="mt-1 block text-xs text-ink-muted">
                        {formatMoney(p.price)}
                        {productDeal(p).hasSavings
                          ? ` · antes ${formatMoney(productDeal(p).normal!)}`
                          : ""}
                      </span>
                      <span className="mt-2 block text-[11px] font-bold uppercase tracking-wide text-accent">
                        Elegir
                      </span>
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

function ProductThumb({ product }: { product: Product }) {
  const src = productImageSrc(product);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-28 w-full object-cover"
      />
    );
  }
  return (
    <div className="flex h-28 items-center justify-center bg-bg text-[11px] font-bold uppercase tracking-wide text-ink-muted">
      Sin foto
    </div>
  );
}
