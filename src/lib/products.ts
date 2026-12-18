import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
  type DocumentData,
} from "firebase/firestore";
import { getDb } from "./firebase";
import type { Product } from "./types";

function mapProduct(id: string, data: DocumentData): Product {
  return {
    id,
    name: data.name,
    price: data.price,
    priceNormal:
      typeof data.priceNormal === "number" ? data.priceNormal : undefined,
    stock: data.stock,
    barcode: data.barcode || undefined,
    sku: data.sku || undefined,
    imageUrl: data.imageUrl || undefined,
    active: data.active !== false,
    createdAt: data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt ?? Date.now(),
  };
}

export async function listProducts(activeOnly = false): Promise<Product[]> {
  const q = query(collection(getDb(), "products"), orderBy("name"));
  const snap = await getDocs(q);
  const products = snap.docs.map((d) => mapProduct(d.id, d.data()));
  return activeOnly ? products.filter((p) => p.active) : products;
}

export async function findProductByCode(code: string): Promise<Product | null> {
  const trimmed = code.trim();
  if (!trimmed) return null;

  const byBarcode = query(
    collection(getDb(), "products"),
    where("barcode", "==", trimmed),
  );
  const barcodeSnap = await getDocs(byBarcode);
  if (!barcodeSnap.empty) {
    const d = barcodeSnap.docs[0];
    return mapProduct(d.id, d.data());
  }

  const bySku = query(collection(getDb(), "products"), where("sku", "==", trimmed));
  const skuSnap = await getDocs(bySku);
  if (!skuSnap.empty) {
    const d = skuSnap.docs[0];
    return mapProduct(d.id, d.data());
  }

  return null;
}

/** Siguiente SKU numérico (0001, 0002…) o código de barras interno secuencial. */
export async function getNextProductCode(
  kind: "sku" | "barcode",
): Promise<string> {
  const products = await listProducts();

  if (kind === "sku") {
    const nums = products
      .map((p) => p.sku)
      .filter((s): s is string => typeof s === "string" && /^\d+$/.test(s))
      .map((s) => Number(s));
    const next = (nums.length ? Math.max(...nums) : 1000) + 1;
    return String(next).padStart(4, "0");
  }

  const nums = products
    .map((p) => p.barcode)
    .filter((s): s is string => typeof s === "string" && /^\d+$/.test(s))
    .map((s) => Number(s));
  const next = (nums.length ? Math.max(...nums) : 200000000000) + 1;
  return String(next);
}

export async function createProduct(
  input: Omit<Product, "id" | "createdAt" | "updatedAt">,
): Promise<string> {
  const now = Date.now();
  let barcode = input.barcode;
  let sku = input.sku;

  if (!barcode && !sku) {
    sku = await getNextProductCode("sku");
  }

  const ref = await addDoc(collection(getDb(), "products"), {
    ...input,
    priceNormal: input.priceNormal ?? null,
    barcode: barcode || null,
    sku: sku || null,
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateProduct(
  id: string,
  input: Partial<Omit<Product, "id" | "createdAt">>,
): Promise<void> {
  const payload: Record<string, unknown> = {
    ...input,
    updatedAt: Date.now(),
  };
  if ("priceNormal" in input) {
    payload.priceNormal = input.priceNormal ?? null;
  }
  await updateDoc(doc(getDb(), "products", id), payload);
}
