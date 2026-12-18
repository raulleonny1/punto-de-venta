import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
  type DocumentData,
} from "firebase/firestore";
import { getDb, getFirebaseAuth, getFirebaseProjectId } from "./firebase";
import type { Product } from "./types";

const LIST_FIELDS = [
  "name",
  "price",
  "priceNormal",
  "stock",
  "barcode",
  "sku",
  "imageThumb",
  "description",
  "categoryId",
  "categoryName",
  "color",
  "size",
  "active",
  "createdAt",
  "updatedAt",
] as const;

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
    imageThumb: data.imageThumb || undefined,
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

function decodeRestValue(value: Record<string, unknown>): unknown {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue as number;
  if ("booleanValue" in value) return value.booleanValue as boolean;
  if ("nullValue" in value) return null;
  return undefined;
}

function mapRestDocument(doc: {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
}): Product | null {
  if (!doc.name || !doc.fields) return null;
  const id = doc.name.split("/").pop();
  if (!id) return null;
  const data: DocumentData = {};
  for (const [key, raw] of Object.entries(doc.fields)) {
    data[key] = decodeRestValue(raw);
  }
  return mapProduct(id, data);
}

/** Lista rápida: no descarga imageUrl pesados (REST + field mask). */
async function listProductsLight(): Promise<Product[]> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Sin sesión");

  const token = await user.getIdToken();
  const projectId = getFirebaseProjectId();
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "products" }],
        select: {
          fields: LIST_FIELDS.map((fieldPath) => ({ fieldPath })),
        },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Firestore list ${res.status}`);
  }

  const rows = (await res.json()) as Array<{ document?: Parameters<typeof mapRestDocument>[0] }>;
  return rows
    .map((row) => (row.document ? mapRestDocument(row.document) : null))
    .filter((p): p is Product => Boolean(p))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

async function listProductsFull(): Promise<Product[]> {
  const snap = await getDocs(collection(getDb(), "products"));
  return snap.docs
    .map((d) => mapProduct(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

let migratingPhotos = false;

/** Pasa fotos viejas (imageUrl) a miniaturas para que las listas vuelvan a ser rápidas. */
async function migrateLegacyPhotos(products: Product[]): Promise<void> {
  if (migratingPhotos) return;
  const pending = products.filter(
    (p) =>
      !p.imageThumb &&
      typeof p.imageUrl === "string" &&
      p.imageUrl.startsWith("data:image"),
  );
  if (pending.length === 0) return;

  migratingPhotos = true;
  try {
    const { recompressDataUrl } = await import("./productImages");
    for (const p of pending) {
      try {
        const thumb = await recompressDataUrl(p.imageUrl!);
        await updateDoc(doc(getDb(), "products", p.id), {
          imageThumb: thumb,
          imageUrl: deleteField(),
          updatedAt: Date.now(),
        });
      } catch {
        // Si no se puede comprimir, al menos no bloqueamos el resto
      }
    }
  } finally {
    migratingPhotos = false;
  }
}

export async function listProducts(activeOnly = false): Promise<Product[]> {
  // Siempre lista liviana primero (con imageThumb). Nunca bloquea con docs pesados.
  let products: Product[];
  try {
    products = await listProductsLight();
  } catch {
    products = await listProductsFull();
  }

  // Migración de fotos viejas en segundo plano (no retrasa la pantalla)
  void (async () => {
    if (!products.some((p) => !p.imageThumb)) return;
    try {
      const full = await listProductsFull();
      await migrateLegacyPhotos(full);
    } catch {
      // ignore
    }
  })();

  return activeOnly ? products.filter((p) => p.active) : products;
}

export async function getProduct(id: string): Promise<Product | null> {
  const snap = await getDoc(doc(getDb(), "products", id));
  if (!snap.exists()) return null;
  return mapProduct(snap.id, snap.data());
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

  const thumb = input.imageThumb || input.imageUrl || null;

  const ref = await addDoc(
    collection(getDb(), "products"),
    stripUndefined({
      name: input.name,
      price: input.price,
      priceNormal: input.priceNormal ?? null,
      stock: input.stock,
      barcode: barcode || null,
      sku: sku || null,
      imageThumb: thumb,
      imageUrl: null,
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

export async function updateProduct(
  id: string,
  input: Partial<Omit<Product, "id" | "createdAt">>,
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: Date.now() };

  for (const key of [
    "name",
    "price",
    "stock",
    "active",
    "description",
    "priceNormal",
    "barcode",
    "sku",
    "categoryId",
    "categoryName",
    "color",
    "size",
  ] as const) {
    if (key in input) {
      payload[key] = input[key] ?? null;
    }
  }

  if ("imageThumb" in input || "imageUrl" in input) {
    payload.imageThumb = input.imageThumb ?? input.imageUrl ?? null;
    payload.imageUrl = deleteField();
  }

  await updateDoc(doc(getDb(), "products", id), stripUndefined(payload));
}

/**
 * Quita fotos pesadas viejas (imageUrl) y deja solo miniaturas.
 * Ejecutar una vez desde Ajustes si el catálogo va lento.
 */
export async function slimHeavyProductImages(): Promise<number> {
  const { recompressDataUrl } = await import("./productImages");
  const snap = await getDocs(collection(getDb(), "products"));
  let fixed = 0;

  for (const d of snap.docs) {
    const data = d.data();
    const heavy =
      typeof data.imageUrl === "string" && data.imageUrl.length > 80_000;
    const missingThumb = !data.imageThumb && typeof data.imageUrl === "string";
    if (!heavy && !missingThumb) continue;

    try {
      const source = data.imageThumb || data.imageUrl;
      if (typeof source !== "string") continue;
      const thumb = await recompressDataUrl(source);
      await updateDoc(doc(getDb(), "products", d.id), {
        imageThumb: thumb,
        imageUrl: deleteField(),
        updatedAt: Date.now(),
      });
      fixed += 1;
    } catch {
      await updateDoc(doc(getDb(), "products", d.id), {
        imageUrl: deleteField(),
        updatedAt: Date.now(),
      });
      fixed += 1;
    }
  }

  return fixed;
}
