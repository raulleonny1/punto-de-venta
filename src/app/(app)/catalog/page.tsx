"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatMoney, productDeal } from "@/lib/format";
import { listProducts } from "@/lib/products";
import type { Product } from "@/lib/types";

export default function CatalogPage() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void listProducts()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-6 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Inventario
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Catálogo</h1>
        </div>
        {isAdmin ? (
          <div className="flex gap-2">
            <Link
              href="/labels"
              className="rounded-2xl bg-bg-elevated px-3 py-3 text-sm font-bold text-ink"
            >
              Etiquetas
            </Link>
            <Link
              href="/catalog/new"
              className="rounded-2xl bg-accent px-4 py-3 text-sm font-bold text-white"
            >
              + Nuevo
            </Link>
          </div>
        ) : null}
      </header>

      {loading ? (
        <p className="text-ink-muted">Cargando…</p>
      ) : (
        <ul className="animate-rise space-y-3">
          {products.map((p) => (
            <li key={p.id}>
              {isAdmin ? (
                <Link
                  href={`/catalog/${p.id}`}
                  className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-bg-elevated px-4 py-4"
                >
                  <ProductRow product={p} />
                </Link>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-bg-elevated px-4 py-4">
                  <ProductRow product={p} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!loading && products.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          No hay productos todavía.
        </p>
      ) : null}
    </div>
  );
}

function ProductRow({ product }: { product: Product }) {
  const deal = productDeal(product);
  return (
    <>
      <div>
        <p className="font-semibold text-ink">{product.name}</p>
        <p className="mt-1 text-xs text-ink-muted">
          {product.barcode
            ? `Barras ${product.barcode}`
            : product.sku
              ? `Núm. ${product.sku}`
              : "Sin código"}
          {" · "}Stock {product.stock}
          {!product.active ? " · Inactivo" : ""}
        </p>
      </div>
      <div className="text-right">
        {deal.hasSavings ? (
          <p className="text-xs text-ink-muted line-through">
            {formatMoney(deal.normal!)}
          </p>
        ) : null}
        <p className="font-display text-xl text-accent">
          {formatMoney(deal.sale)}
        </p>
        {deal.hasSavings ? (
          <p className="text-[11px] font-semibold text-ink-muted">
            Ahorras {formatMoney(deal.savings)}
          </p>
        ) : null}
      </div>
    </>
  );
}
