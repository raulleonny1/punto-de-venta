"use client";

import { useEffect, useMemo, useState } from "react";
import { LabelBarcode } from "@/components/LabelBarcode";
import { useAuth } from "@/context/AuthContext";
import { formatMoney, productDeal } from "@/lib/format";
import { listProducts } from "@/lib/products";
import type { Product } from "@/lib/types";
import "./labels-print.css";

/** Medidas del adhesivo de ejemplo.docx: 105 × 37 mm, 2 columnas en A4. */
const COLS = 2;
const ROWS = 8;
const PER_SHEET = COLS * ROWS;

function productCode(p: Product): string {
  return p.barcode || p.sku || "";
}

export default function LabelsPage() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void listProducts(true)
      .then((items) => {
        const withCode = items.filter((p) => Boolean(productCode(p)));
        setProducts(withCode);
        // 0 por defecto: solo se imprimen los que marques (+), no se mezclan todos
        const initial: Record<string, number> = {};
        for (const p of withCode) initial[p.id] = 0;
        setSelected(initial);
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const labels = useMemo(() => {
    const list: Product[] = [];
    for (const p of products) {
      const qty = selected[p.id] ?? 0;
      for (let i = 0; i < qty; i++) list.push(p);
    }
    return list;
  }, [products, selected]);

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
    setSelected((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(99, qty)),
    }));
  }

  function selectAll(qty: number) {
    const next: Record<string, number> = {};
    for (const p of products) next[p.id] = qty;
    setSelected(next);
  }

  if (!isAdmin) {
    return (
      <p className="px-5 pt-10 text-sm text-ink-muted">
        Solo administradores pueden imprimir etiquetas.
      </p>
    );
  }

  return (
    <div className="labels-app">
      <div className="no-print px-5 pt-8 pb-6">
        <header className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Adhesivos A4
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Etiquetas</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Formato fijo: 105×37 mm · 2×8 = 16 por hoja A4
          </p>
          <p className="mt-2 rounded-2xl bg-accent-soft px-3 py-2 text-sm font-medium text-accent">
            Solo se imprimen productos con cantidad mayor a 0. Así no se mezclan
            con los que ya imprimiste.
          </p>
        </header>

        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => selectAll(1)}
            className="rounded-xl bg-bg-elevated px-3 py-2 text-sm font-semibold"
          >
            1 de cada uno
          </button>
          <button
            type="button"
            onClick={() => selectAll(0)}
            className="rounded-xl bg-bg-elevated px-3 py-2 text-sm font-semibold"
          >
            Limpiar todo
          </button>
          <button
            type="button"
            onClick={() => {
              if (labels.length === 0) return;
              if (
                !confirm(
                  `Se van a imprimir ${labels.length} etiqueta(s) de ${
                    new Set(labels.map((l) => l.id)).size
                  } producto(s).\n\n¿Continuar?`,
                )
              ) {
                return;
              }
              window.print();
            }}
            disabled={labels.length === 0}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            Imprimir ({labels.length})
          </button>
        </div>

        {loading ? (
          <p className="text-ink-muted">Cargando productos…</p>
        ) : products.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No hay productos con código o SKU. Regístralos en Catálogo.
          </p>
        ) : (
          <ul className="space-y-2">
            {products.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-bg-elevated px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{p.name}</p>
                  <p className="text-xs text-ink-muted">
                    {productCode(p)} · {formatMoney(p.price)}
                    {productDeal(p).hasSavings
                      ? ` (normal ${formatMoney(productDeal(p).normal!)})`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="h-9 w-9 rounded-lg bg-bg text-lg font-bold"
                    onClick={() => setQty(p.id, (selected[p.id] ?? 0) - 1)}
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-semibold">
                    {selected[p.id] ?? 0}
                  </span>
                  <button
                    type="button"
                    className="h-9 w-9 rounded-lg bg-bg text-lg font-bold"
                    onClick={() => setQty(p.id, (selected[p.id] ?? 0) + 1)}
                  >
                    +
                  </button>
                </div>
              </li>
            ))}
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
