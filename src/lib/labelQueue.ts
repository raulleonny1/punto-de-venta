import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDb } from "./firebase";

const QUEUE_DOC = ["settings", "labelQueue"] as const;
const DONE_DOC = ["settings", "labelPrinted"] as const;

/** IDs elegidos para imprimir (1 etiqueta cada uno). */
export type LabelQueueIds = string[];

export async function loadLabelQueue(): Promise<LabelQueueIds> {
  const snap = await getDoc(doc(getDb(), ...QUEUE_DOC));
  if (!snap.exists()) return [];
  const ids = snap.data()?.ids;
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is string => typeof id === "string" && id.length > 0);
}

export async function saveLabelQueue(ids: LabelQueueIds): Promise<void> {
  const unique = Array.from(new Set(ids));
  await setDoc(
    doc(getDb(), ...QUEUE_DOC),
    { ids: unique, updatedAt: Date.now() },
    { merge: true },
  );
}

/** Productos ya impresos: no vuelven a la sección Imprimir. */
export async function loadPrintedIds(): Promise<string[]> {
  const snap = await getDoc(doc(getDb(), ...DONE_DOC));
  if (!snap.exists()) return [];
  const ids = snap.data()?.ids;
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is string => typeof id === "string" && id.length > 0);
}

export async function markPrinted(ids: string[]): Promise<void> {
  const current = await loadPrintedIds();
  const next = Array.from(new Set([...current, ...ids]));
  await setDoc(
    doc(getDb(), ...DONE_DOC),
    { ids: next, updatedAt: Date.now() },
    { merge: true },
  );
  await saveLabelQueue([]);
}
