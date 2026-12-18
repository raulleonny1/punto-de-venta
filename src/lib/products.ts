import {
  addDoc,
  collection,
  doc,
  getDocs,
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
    description: data.description || undefined,
    categoryId: data.categoryId || undefined,
    categoryName: data.categoryName || undefined,
    color: data.color || undefined,
    size: data.size || undefined,
    active: data.active !== false,
    createdAt: data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt ?? Date.now(),
  };
}

function stripUndefined<T extends Record<string, unknown>>(data: T): T {
  const out = { ...data };
  for (const key of Object.keys(out)) {
    if (out[key] === undefined) delete out[key];
  }
  return out;
}

export async function listProducts(activeOnly = false): Promise<Product[]> {
  const snap = await getDocs(collection(getDb(), "products"));
  const products = snap.docs
    .map((d) => mapProduct(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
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

  const ref = await addDoc(
    collection(getDb(), "products"),
    stripUndefined({
      name: input.name,
      price: input.price,
      priceNormal: input.priceNormal ?? null,
      stock: input.stock,
      barcode: barcode || null,
      sku: sku || null,
      imageUrl: input.imageUrl || null,
      description: input.description || null,
      categoryId: input.categoryId || null,
      categoryName: input.categoryName || null,
      color: input.color || null,
      size: input.size || null,
      active: input.active !== false,
      createdAt: now,
      updatedAt: now,
    }),
  );
  return ref.id;
}

function nullableFields(
  input: Partial<Omit<Product, "id" | "createdAt">>,
): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...input };
  for (const key of [
    "priceNormal",
    "barcode",
    "sku",
    "categoryId",
    "categoryName",
    "color",
    "size",
    "imageUrl",
    "description",
  ] as const) {
    if (key in input) {
      payload[key] = input[key] ?? null;
    }
  }
  return payload;
}

export async function updateProduct(
  id: string,
  input: Partial<Omit<Product, "id" | "createdAt">>,
): Promise<void> {
  await updateDoc(
    doc(getDb(), "products", id),
    stripUndefined({
      ...nullableFields(input),
      updatedAt: Date.now(),
    }),
  );
}
