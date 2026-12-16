import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { getDb } from "./firebase";
import type {
  CartItem,
  PaymentMethod,
  Sale,
  SaleItem,
  SaleStatus,
  SaleType,
} from "./types";

function mapSale(id: string, data: DocumentData): Sale {
  return {
    id,
    items: data.items ?? [],
    total: data.total,
    paymentMethod: data.paymentMethod,
    cashierId: data.cashierId,
    cashierName: data.cashierName,
    sellerId: data.sellerId,
    sellerName: data.sellerName,
    ticketCode: data.ticketCode ?? id.slice(0, 6).toUpperCase(),
    status: (data.status as SaleStatus) ?? "paid",
    createdAt: data.createdAt,
    paidAt: data.paidAt,
    type: data.type,
  };
}

function saleTypeFromItems(items: CartItem[]): SaleType {
  const hasProduct = items.some((i) => i.kind === "product");
  const hasTicket = items.some((i) => i.kind === "ticket");
  if (hasProduct && hasTicket) return "mixed";
  if (hasTicket) return "ticket";
  return "product";
}

function toSaleItems(items: CartItem[]): SaleItem[] {
  return items.map((item) => {
    if (item.kind === "product") {
      return {
        kind: "product",
        name: item.name,
        price: item.price,
        qty: item.qty,
        productId: item.productId,
      };
    }
    return {
      kind: "ticket",
      name: `${item.eventTitle} · ${item.label}`,
      price: item.price,
      qty: 1,
      eventId: item.eventId,
      seatId: item.seatId,
      label: item.label,
    };
  });
}

function makeTicketCode(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return String(n);
}

async function applyStockAndSeats(
  saleId: string,
  items: CartItem[],
): Promise<void> {
  const batch = writeBatch(getDb());
  let hasSeatUpdates = false;

  for (const item of items) {
    if (item.kind === "ticket") {
      hasSeatUpdates = true;
      batch.update(doc(getDb(), "events", item.eventId, "seats", item.seatId), {
        status: "sold",
        saleId,
      });
    }
  }

  if (hasSeatUpdates) await batch.commit();

  for (const item of items) {
    if (item.kind === "product") {
      const productRef = doc(getDb(), "products", item.productId);
      const snap = await getDoc(productRef);
      if (snap.exists()) {
        const stock = Math.max(0, (snap.data().stock ?? 0) - item.qty);
        await updateDoc(productRef, { stock, updatedAt: Date.now() });
      }
    }
  }
}

/** Venta directa cobrada (admin / cajero). */
export async function createSale(input: {
  items: CartItem[];
  paymentMethod: PaymentMethod;
  cashierId: string;
  cashierName: string;
}): Promise<string> {
  const saleItems = toSaleItems(input.items);
  const total = saleItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const ticketCode = makeTicketCode();

  const saleRef = await addDoc(collection(getDb(), "sales"), {
    items: saleItems,
    total,
    paymentMethod: input.paymentMethod,
    cashierId: input.cashierId,
    cashierName: input.cashierName,
    ticketCode,
    status: "paid",
    createdAt: Date.now(),
    paidAt: Date.now(),
    type: saleTypeFromItems(input.items),
  });

  await applyStockAndSeats(saleRef.id, input.items);
  return saleRef.id;
}

/** Vendedor: envía pedido pendiente a caja con código. */
export async function createPendingSale(input: {
  items: CartItem[];
  sellerId: string;
  sellerName: string;
}): Promise<{ id: string; ticketCode: string }> {
  const saleItems = toSaleItems(input.items);
  const total = saleItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const ticketCode = makeTicketCode();

  const saleRef = await addDoc(collection(getDb(), "sales"), {
    items: saleItems,
    total,
    sellerId: input.sellerId,
    sellerName: input.sellerName,
    ticketCode,
    status: "pending",
    createdAt: Date.now(),
    type: saleTypeFromItems(input.items),
  });

  return { id: saleRef.id, ticketCode };
}

/** Cajero: cobra un pendiente. */
export async function payPendingSale(input: {
  saleId: string;
  paymentMethod: PaymentMethod;
  cashierId: string;
  cashierName: string;
  cartItemsForStock?: CartItem[];
}): Promise<void> {
  const ref = doc(getDb(), "sales", input.saleId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Venta no encontrada");
  const data = snap.data();
  if (data.status !== "pending") throw new Error("Esta venta ya no está pendiente");

  await updateDoc(ref, {
    status: "paid",
    paymentMethod: input.paymentMethod,
    cashierId: input.cashierId,
    cashierName: input.cashierName,
    paidAt: Date.now(),
  });

  const items = (data.items ?? []) as SaleItem[];
  const asCart: CartItem[] = items.map((item) => {
    if (item.kind === "ticket") {
      return {
        kind: "ticket",
        eventId: item.eventId!,
        eventTitle: item.name,
        seatId: item.seatId!,
        label: item.label ?? item.seatId!,
        price: item.price,
        qty: 1,
      };
    }
    return {
      kind: "product",
      productId: item.productId!,
      name: item.name,
      price: item.price,
      qty: item.qty,
    };
  });

  await applyStockAndSeats(input.saleId, input.cartItemsForStock ?? asCart);
}

export async function findSaleByTicketCode(
  code: string,
): Promise<Sale | null> {
  const trimmed = code.trim();
  if (!trimmed) return null;
  const q = query(
    collection(getDb(), "sales"),
    where("ticketCode", "==", trimmed),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return mapSale(snap.docs[0].id, snap.docs[0].data());
}

export async function listPendingSales(): Promise<Sale[]> {
  const q = query(
    collection(getDb(), "sales"),
    where("status", "==", "pending"),
    orderBy("createdAt", "desc"),
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapSale(d.id, d.data()));
  } catch {
    // Si falta índice compuesto, caemos a filtro local
    const all = await listSales();
    return all.filter((s) => s.status === "pending");
  }
}

export async function listSales(options?: {
  cashierId?: string;
  sellerId?: string;
}): Promise<Sale[]> {
  const q = query(collection(getDb(), "sales"), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  let sales = snap.docs.map((d) => mapSale(d.id, d.data()));
  if (options?.cashierId) {
    sales = sales.filter(
      (s) => s.cashierId === options.cashierId || s.sellerId === options.cashierId,
    );
  }
  if (options?.sellerId) {
    sales = sales.filter((s) => s.sellerId === options.sellerId);
  }
  return sales;
}
