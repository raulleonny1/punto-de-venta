import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDb } from "./firebase";

/** productId → cantidad de etiquetas en la cola de impresión */
export type LabelQueue = Record<string, number>;

const DOC = ["settings", "labelQueue"] as const;

export async function loadLabelQueue(): Promise<LabelQueue> {
  const snap = await getDoc(doc(getDb(), ...DOC));
  if (!snap.exists()) return {};
  const items = snap.data()?.items;
  if (!items || typeof items !== "object") return {};

  const out: LabelQueue = {};
  for (const [id, qty] of Object.entries(items as Record<string, unknown>)) {
    const n = typeof qty === "number" ? qty : Number(qty);
    if (Number.isFinite(n) && n > 0) out[id] = Math.min(99, Math.floor(n));
  }
  return out;
}

export async function saveLabelQueue(items: LabelQueue): Promise<void> {
  const clean: LabelQueue = {};
  for (const [id, qty] of Object.entries(items)) {
    if (qty > 0) clean[id] = Math.min(99, Math.floor(qty));
  }
  await setDoc(
    doc(getDb(), ...DOC),
    { items: clean, updatedAt: Date.now() },
    { merge: true },
  );
}
