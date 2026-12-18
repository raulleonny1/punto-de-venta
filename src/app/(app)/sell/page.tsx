"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { CartSheet } from "@/components/CartSheet";
import { TicketCodeModal } from "@/components/TicketCodeModal";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { formatMoney, productDeal } from "@/lib/format";
import { productImageSrc } from "@/lib/productImages";
import { findProductByCode, listProducts } from "@/lib/products";
import type { Product } from "@/lib/types";

export default function SellPage() {
  const { profile, isSeller, canCharge } = useAuth();
  const { addProduct, count, total } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listProducts(true)
      .then((items) => {
        if (!cancelled) setProducts(items);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const lookup = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value) return;
      setMessage(null);
      try {
        const product = await findProductByCode(value);
        if (!product || !product.active) {
          setMessage("No encontrado. Prueba otro código o número.");
          return;
        }
        addProduct(product);
        setFlash(true);
        setTimeout(() => setFlash(false), 700);
        setMessage(`+ ${product.name}`);
        setCode("");
      } catch {
        setMessage("Error al buscar. Revisa Firebase.");
      }
    },
    [addProduct],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void lookup(code);
  }

  return (
    <div className="px-4 pt-6 sm:px-5 sm:pt-8">
      <header className="animate-rise mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Hola, {profile?.name ?? "usuario"}
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">Vender</h1>
        {isSeller && !canCharge ? (
          <p className="mt-2 text-sm text-ink-muted">
            Marca productos y envía a caja. Te saldrá un número para cobrar.
          </p>
        ) : null}
      </header>

      <form
        onSubmit={onSubmit}
        className={`animate-rise mb-4 rounded-3xl border border-line bg-bg-elevated p-3 ${
          flash ? "animate-scan" : ""
        }`}
      >
        <label className="mb-2 block px-1 text-xs font-bold uppercase tracking-wider text-ink-muted">
          Código de barras o número
        </label>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            placeholder="Escanear o escribir…"
            className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 py-3.5 text-base outline-none ring-accent focus:ring-2 md:py-4"
          />
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="rounded-2xl bg-ink px-4 font-semibold text-white"
            aria-label="Abrir cámara"
          >
            Cam
          </button>
          <button
            type="submit"
            className="rounded-2xl bg-accent px-4 font-semibold text-white"
          >
            OK
          </button>
        </div>
        {message ? (
          <p className="mt-2 px-1 text-sm font-medium text-accent">{message}</p>
        ) : null}
      </form>

      <section className="animate-rise">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-display text-2xl text-ink">Catálogo rápido</h2>
          <span className="text-xs font-semibold text-ink-muted">
            {products.length} activos
          </span>
        </div>
        {loadingProducts ? (
          <p className="py-8 text-center text-sm text-ink-muted">
            Cargando productos…
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                addProduct(p);
                setFlash(true);
                setTimeout(() => setFlash(false), 700);
                setMessage(`+ ${p.name}`);
              }}
              className="overflow-hidden rounded-3xl border border-line bg-bg-elevated text-left transition active:scale-[0.98]"
            >
              {productImageSrc(p) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={productImageSrc(p)}
                  alt=""
                  className="h-28 w-full object-cover"
                />
              ) : (
                <div className="flex h-20 items-center justify-center bg-bg text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                  Sin foto
                </div>
              )}
              <div className="p-4 md:p-5">
                <p className="line-clamp-2 min-h-[2.5rem] font-semibold text-ink">
                  {p.name}
                </p>
                {p.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                    {p.description}
                  </p>
                ) : null}
                {(() => {
                  const deal = productDeal(p);
                  return (
                    <>
                      {deal.hasSavings ? (
                        <p className="mt-2 text-xs text-ink-muted line-through">
                          {formatMoney(deal.normal!)}
                        </p>
                      ) : (
                        <div className="mt-2" />
                      )}
                      <p className="font-display text-xl text-accent">
                        {formatMoney(deal.sale)}
                      </p>
                      {deal.hasSavings ? (
                        <p className="text-[11px] font-semibold text-ink-muted">
                          Ahorro {formatMoney(deal.savings)}
                        </p>
                      ) : null}
                    </>
                  );
                })()}
                <p className="mt-1 text-xs text-ink-muted">
                  {[
                    p.categoryName,
                    p.color,
                    p.size,
                    `Stock ${p.stock}`,
                    p.sku || p.barcode,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </button>
          ))}
        </div>
        {!loadingProducts && products.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-muted">
            Aún no hay productos. Agrégalos en Catálogo.
          </p>
        ) : null}
      </section>

      {count > 0 ? (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="shell-dock fixed bottom-[5.5rem] left-1/2 z-30 flex -translate-x-1/2 items-center justify-between rounded-2xl bg-accent px-5 py-4 text-white shadow-lg shadow-accent/30 md:bottom-[6.5rem] md:py-5"
        >
          <span className="font-semibold md:text-lg">{count} en carrito</span>
          <span className="font-display text-xl md:text-2xl">{formatMoney(total)}</span>
        </button>
      ) : null}

      {receiptId ? (
        <div className="shell-dock fixed top-4 left-1/2 z-40 -translate-x-1/2 animate-rise rounded-2xl bg-ink px-4 py-3 text-sm text-white md:text-base">
          Venta {receiptId.slice(0, 8)} registrada
          <button
            type="button"
            className="ml-3 font-semibold underline"
            onClick={() => setReceiptId(null)}
          >
            OK
          </button>
        </div>
      ) : null}

      {ticketCode ? (
        <TicketCodeModal
          code={ticketCode}
          onClose={() => setTicketCode(null)}
        />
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

      <CartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onSold={(id) => setReceiptId(id)}
        onSentToCashier={(code) => setTicketCode(code)}
      />
    </div>
  );
}
