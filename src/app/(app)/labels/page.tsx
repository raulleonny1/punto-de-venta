"use client";

import { useEffect, useMemo, useState } from "react";
import { LabelBarcode } from "@/components/LabelBarcode";
import { useAuth } from "@/context/AuthContext";
import { formatMoney, productDeal } from "@/lib/format";
import {
  loadLabelQueue,
  loadPrintedIds,
  markPrinted,
  returnQueueToChoose,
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
  const [ready, setReady] = useState(false);
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [busyId, setBusyId] = useState<string | null>(null);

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
        if (queue.length > 0) setSaveState("saved");
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const byId = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const printedSet = useMemo(() => new Set(printedIds), [printedIds]);
  const queueSet = useMemo(() => new Set(queueIds), [queueIds]);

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
  const sheetCount = Math.max(1, Math.ceil(labels.length / PER_SHEET) || 1);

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

  async function selectProduct(id: string) {
    if (!ready || busyId) return;
    const next = queueIds.includes(id) ? queueIds : [...queueIds, id];
    setBusyId(id);
    setSaveState("saving");
    setQueueIds(next);
    try {
      await saveLabelQueue(next);
      setSaveState("saved");
    } catch {
      setQueueIds(queueIds);
      setSaveState("error");
      alert(
        "No se pudo guardar. Publica firestore.rules (colección settings).",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeFromQueue(id: string) {
    if (!ready) return;
    const next = queueIds.filter((x) => x !== id);
    setQueueIds(next);
    setSaveState("saving");
    try {
      await saveLabelQueue(next);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  async function clearQueue() {
    if (!confirm("¿Vaciar la cola guardada?")) return;
    setQueueIds([]);
    setSaveState("saving");
    try {
      await saveLabelQueue([]);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  /** Cola → Elegir. No toca los ya impresos. */
  async function sendQueueBackToChoose() {
    setSaveState("saving");
    try {
      await returnQueueToChoose();
      setQueueIds([]);
      setSaveState("idle");
    } catch {
      setSaveState("error");
      alert("No se pudo devolver la cola. Revisa reglas Firebase (settings).");
    }
  }

  async function applyPrinted(ids: string[]) {
    if (ids.length === 0) return;
    await markPrinted(ids);
    setPrintedIds((prev) => Array.from(new Set([...prev, ...ids])));
    setQueueIds((prev) => prev.filter((id) => !ids.includes(id)));
  }

  async function printOnPaper() {
    if (labels.length === 0) return;

    setSaveState("saving");
    try {
      await saveLabelQueue(queueIds);
      setSaveState("saved");
    } catch {
      setSaveState("error");
      alert("No se pudo guardar la cola.");
      return;
    }

    if (
      !confirm(
        `Se imprimirán ${labels.length} etiqueta(s) en ${sheetCount} hoja(s).\n\n¿Abrir impresión?`,
      )
    ) {
      return;
    }

    window.print();

    const allOk = confirm(
      `¿Salieron BIEN las ${sheetCount} hoja(s)?\n\n` +
        `OK = todas bien (se ocultan de Elegir).\n` +
        `Cancelar = indicar cuántas salieron bien.`,
    );

    if (allOk) {
      try {
        await applyPrinted(labels.map((p) => p.id));
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
      return;
    }

    // Hojas bien: marcar solo esas; el resto vuelve a Elegir
    let goodSheets = 0;
    if (sheetCount === 1) {
      goodSheets = confirm("¿Salió bien la única hoja?") ? 1 : 0;
    } else {
      const raw = window.prompt(
        `¿Cuántas hojas salieron BIEN? (0 a ${sheetCount})\n` +
          `Ej.: si falló la 2ª de 2, escribe 1.`,
        "0",
      );
      if (raw === null) return;
      const n = Number.parseInt(raw.trim(), 10);
      if (!Number.isFinite(n) || n < 0 || n > sheetCount) {
        alert(`Número inválido. Usa un valor entre 0 y ${sheetCount}.`);
        return;
      }
      goodSheets = n;
    }

    const goodIds = labels
      .slice(0, goodSheets * PER_SHEET)
      .map((p) => p.id);
    const failedIds = labels.slice(goodSheets * PER_SHEET).map((p) => p.id);
    const leaveOut = new Set([...goodIds, ...failedIds]);
    const finalQueue = queueIds.filter((id) => !leaveOut.has(id));

    try {
      if (goodIds.length > 0) {
        await markPrinted(goodIds);
        setPrintedIds((prev) => Array.from(new Set([...prev, ...goodIds])));
      }
      // Fallidas salen de la cola → vuelven a Elegir; impresas siguen ocultas
      await saveLabelQueue(finalQueue);
      setQueueIds(finalQueue);
      setSaveState("saved");
      if (failedIds.length > 0) {
        alert(
          `${failedIds.length} producto(s) de hoja(s) fallida(s) volvieron a Elegir.\n` +
            `Los ya impresos no aparecen.`,
        );
      }
    } catch {
      setSaveState("error");
      alert("No se pudo actualizar. Revisa reglas Firebase (settings).");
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
        ? `Cola guardada: ${queueIds.length} producto(s).`
        : saveState === "error"
          ? "Error al guardar. Publica firestore.rules (settings)."
          : "Elige productos — se guardan al tocar Elegir";

  return (
    <div className="labels-app">
      <div className="no-print px-5 pt-8 pb-6">
        <header className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Adhesivos A4
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Imprimir</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Los ya impresos no vuelven a Elegir. Si falla una hoja, indica
            cuántas salieron bien.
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
          {queueIds.length > 0 ? (
            <button
              type="button"
              onClick={() => void sendQueueBackToChoose()}
              className="mt-3 w-full rounded-xl border border-line bg-bg-elevated px-4 py-3 text-sm font-bold text-ink"
            >
              Devolver cola a Elegir (sin tocar impresos)
            </button>
          ) : null}
        </header>

        {queuedProducts.length > 0 ? (
          <section className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl text-ink">
                Cola ({queuedProducts.length})
                {sheetCount > 1 ? ` · ${sheetCount} hojas` : ""}
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void printOnPaper()}
                  className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white"
                >
                  Imprimir en papel
                </button>
                <button
                  type="button"
                  onClick={() => void clearQueue()}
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
                      onClick={() => void removeFromQueue(p.id)}
                      className="shrink-0 rounded-lg bg-bg px-2 py-1 text-[11px] font-bold text-ink-muted"
                    >
                      Quitar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="mb-6 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-ink-muted">
            Cola vacía. Elige abajo solo lo que falte por imprimir.
          </p>
        )}

        <section>
          <h2 className="mb-3 font-display text-2xl text-ink">
            Elegir ({available.length})
          </h2>
          {loading ? (
            <p className="text-ink-muted">Cargando productos…</p>
          ) : available.length === 0 ? (
            <p className="py-6 text-sm text-ink-muted">
              No hay productos pendientes (los impresos están ocultos).
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {available.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={!ready || busyId === p.id}
                    onClick={() => void selectProduct(p.id)}
                    className="w-full overflow-hidden rounded-2xl border border-line bg-bg-elevated text-left transition active:scale-[0.98] disabled:opacity-60"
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
                        {busyId === p.id ? "Guardando…" : "Elegir"}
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
