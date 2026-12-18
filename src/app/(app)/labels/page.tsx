"use client";

import { useEffect, useMemo, useState } from "react";
import { LabelBarcode } from "@/components/LabelBarcode";
import { useAuth } from "@/context/AuthContext";
import { formatMoney, productDeal } from "@/lib/format";
import {
  loadLabelQueue,
  loadPrintedIds,
  markPrinted,
  returnAllToChoose,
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
  const [recovered, setRecovered] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        // Si falló una hoja, todo vuelve a Elegir (no hay que pelear con la cola)
        let recoveredCount = 0;
        try {
          recoveredCount = await returnAllToChoose();
        } catch {
          // si falla, igual cargamos lo que haya
        }
        const [items, queue, printed] = await Promise.all([
          listProducts(true),
          loadLabelQueue().catch(() => [] as string[]),
          loadPrintedIds().catch(() => [] as string[]),
        ]);
        if (cancelled) return;
        setProducts(items);
        setQueueIds(queue);
        setPrintedIds(printed);
        setRecovered(recoveredCount);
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

  async function sendBackToChoose() {
    setSaveState("saving");
    try {
      const n = await returnAllToChoose();
      setQueueIds([]);
      setPrintedIds([]);
      setRecovered(n);
      setSaveState("idle");
    } catch {
      setSaveState("error");
      alert("No se pudo recuperar. Revisa reglas Firebase (settings).");
    }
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

    const ok = confirm(
      `¿Salieron BIEN las ${sheetCount} hoja(s)?\n\n` +
        `OK = quitar de la cola.\n` +
        `Cancelar = se quedan / puedes volver a elegir si falló una hoja.`,
    );

    if (!ok) {
      // Deja la cola y ofrece volver a Elegir
      if (
        confirm(
          "¿Quieres devolver estos productos a Elegir para marcar de nuevo (ej. solo la 2ª hoja)?",
        )
      ) {
        await sendBackToChoose();
      }
      return;
    }

    const ids = labels.map((p) => p.id);
    try {
      await markPrinted(ids);
      setPrintedIds((prev) => Array.from(new Set([...prev, ...ids])));
      setQueueIds((prev) => prev.filter((id) => !ids.includes(id)));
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
            Elige → se guarda → Imprimir en papel. Si falla una hoja, vuelve a
            Elegir.
          </p>
          {recovered > 0 ? (
            <p className="mt-2 rounded-2xl bg-accent-soft px-3 py-2 text-sm font-medium text-accent">
              Se recuperaron {recovered} producto(s) para que vuelvas a elegir
              (útil si falló la 2ª hoja).
            </p>
          ) : null}
          <p
            className={`mt-2 rounded-2xl px-3 py-2 text-sm font-medium ${
              saveState === "error"
                ? "bg-accent-soft text-accent"
                : "bg-bg-elevated text-ink-muted"
            }`}
          >
            {saveLabel}
          </p>
          <button
            type="button"
            onClick={() => void sendBackToChoose()}
            className="mt-3 w-full rounded-xl border border-line bg-bg-elevated px-4 py-3 text-sm font-bold text-ink"
          >
            Volver a elegir (recuperar cola / impresos)
          </button>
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
            Cola vacía. Elige abajo los de la hoja que falte.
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
              No hay productos para elegir. Usa “Volver a elegir” arriba.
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
