"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartItem, CartProductItem, CartTicketItem, Product } from "@/lib/types";

type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  addProduct: (product: Product, qty?: number) => void;
  addTicket: (ticket: Omit<CartTicketItem, "kind" | "qty">) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  itemKey: (item: CartItem) => string;
};

const CartContext = createContext<CartContextValue | null>(null);

function keyOf(item: CartItem): string {
  if (item.kind === "product") return `p:${item.productId}`;
  return `t:${item.eventId}:${item.seatId}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const addProduct = useCallback((product: Product, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find(
        (i) => i.kind === "product" && i.productId === product.id,
      ) as CartProductItem | undefined;
      if (existing) {
        return prev.map((i) =>
          i.kind === "product" && i.productId === product.id
            ? { ...i, qty: i.qty + qty }
            : i,
        );
      }
      const next: CartProductItem = {
        kind: "product",
        productId: product.id,
        name: product.name,
        price: product.price,
        qty,
        code: product.barcode || product.sku,
      };
      return [...prev, next];
    });
  }, []);

  const addTicket = useCallback((ticket: Omit<CartTicketItem, "kind" | "qty">) => {
    setItems((prev) => {
      if (
        prev.some(
          (i) =>
            i.kind === "ticket" &&
            i.eventId === ticket.eventId &&
            i.seatId === ticket.seatId,
        )
      ) {
        return prev;
      }
      return [...prev, { ...ticket, kind: "ticket", qty: 1 }];
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((prev) =>
      prev
        .map((i) => {
          if (keyOf(i) !== key) return i;
          if (i.kind === "ticket") return i;
          return { ...i, qty };
        })
        .filter((i) => (i.kind === "product" ? i.qty > 0 : true)),
    );
  }, []);

  const remove = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => keyOf(i) !== key));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const total = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.qty, 0),
    [items],
  );
  const count = useMemo(
    () => items.reduce((sum, i) => sum + i.qty, 0),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      count,
      total,
      addProduct,
      addTicket,
      setQty,
      remove,
      clear,
      itemKey: keyOf,
    }),
    [items, count, total, addProduct, addTicket, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
