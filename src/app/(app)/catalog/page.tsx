"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listCategories } from "@/lib/catalog";
import { formatMoney, productDeal } from "@/lib/format";
import { productImageSrc } from "@/lib/productImages";
import { listProducts } from "@/lib/products";
import type { Category, Product } from "@/lib/types";

export default function CatalogPage() {
  const { isAdmin, canCharge } = useAuth();
  const canEditCatalog = isAdmin || canCharge;
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterCategory, setFilterCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void listProducts()
      .then((items) => {
        if (!cancelled) setProducts(items);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    void listCategories(true)
      .then((cats) => {
        if (!cancelled) setCategories(cats);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (filterCategory === "all") return products;
    if (filterCategory === "none") {
      return products.filter((p) => !p.categoryId);
    }
    return products.filter((p) => p.categoryId === filterCategory);
  }, [products, filterCategory]);

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-6 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Inventario
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Catálogo</h1>
        </div>
        {canEditCatalog ? (
          <div className="flex flex-wrap justify-end gap-2">
            {isAdmin ? (
              <>
                <Link
                  href="/catalog/taxonomy"
                  className="rounded-2xl bg-bg-elevated px-3 py-3 text-sm font-bold text-ink"
                >
                  Clasificar
                </Link>
                <Link
                  href="/labels"
                  className="rounded-2xl bg-bg-elevated px-3 py-3 text-sm font-bold text-ink"
                >
                  Etiquetas
                </Link>
              </>
            ) : null}
            <Link
              href="/catalog/new"
              className="rounded-2xl bg-accent px-4 py-3 text-sm font-bold text-white"
            >
              + Nuevo
            </Link>
          </div>
        ) : null}
      </header>

      {!loading && (categories.length > 0 || products.some((p) => p.categoryId)) ? (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          <FilterChip
            active={filterCategory === "all"}
            onClick={() => setFilterCategory("all")}
            label="Todas"
          />
          {categories.map((c) => (
            <FilterChip
              key={c.id}
              active={filterCategory === c.id}
              onClick={() => setFilterCategory(c.id)}
              label={c.name}
            />
          ))}
          <FilterChip
            active={filterCategory === "none"}
            onClick={() => setFilterCategory("none")}
            label="Sin categoría"
          />
        </div>
      ) : null}

      {loading ? (
        <p className="text-ink-muted">Cargando…</p>
      ) : (
        <ul className="animate-rise grid gap-3 md:grid-cols-2">
          {filtered.map((p) => (
            <li key={p.id} className="min-w-0">
              {canEditCatalog ? (
                <Link
                  href={`/catalog/${p.id}`}
                  className="flex h-full items-center justify-between gap-3 rounded-3xl border border-line bg-bg-elevated px-4 py-4 active:scale-[0.99]"
                >
                  <ProductRow product={p} showEditHint />
                </Link>
              ) : (
                <div className="flex h-full items-center justify-between gap-3 rounded-3xl border border-line bg-bg-elevated px-4 py-4">
                  <ProductRow product={p} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!loading && filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          No hay productos en este filtro.
        </p>
      ) : null}
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold ${
        active ? "bg-accent text-white" : "bg-bg-elevated text-ink-muted"
      }`}
    >
      {label}
    </button>
  );
}

function ProductRow({
  product,
  showEditHint = false,
}: {
  product: Product;
  showEditHint?: boolean;
}) {
  const deal = productDeal(product);
  const meta = [
    product.categoryName,
    product.color,
    product.size,
    product.barcode
      ? `Barras ${product.barcode}`
      : product.sku
        ? `Núm. ${product.sku}`
        : null,
    `Stock ${product.stock}`,
    !product.active ? "Inactivo" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {productImageSrc(product) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={productImageSrc(product)}
            alt=""
            className="h-14 w-14 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-bg text-[10px] font-bold uppercase tracking-wide text-ink-muted">
            Sin
          </div>
        )}
        <div className="min-w-0">
          <p className="font-semibold text-ink">{product.name}</p>
          {product.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
              {product.description}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-ink-muted">{meta}</p>
        </div>
      </div>
      <div className="shrink-0 text-right">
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
        {showEditHint ? (
          <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-accent">
            Editar
          </p>
        ) : null}
      </div>
    </>
  );
}
