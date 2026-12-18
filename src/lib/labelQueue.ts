import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDb } from "./firebase";

const QUEUE_DOC = ["settings", "labelQueue"] as const;
const DONE_DOC = ["settings", "labelPrinted"] as const;

/** IDs elegidos para imprimir (1 etiqueta cada uno). */
export type LabelQueueIds = string[];

function asIdList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter(
      (id): id is string => typeof id === "string" && id.length > 0,
    );
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, qty]) => {
        const n = typeof qty === "number" ? qty : Number(qty);
        return Number.isFinite(n) && n > 0;
      })
      .map(([id]) => id);
  }
  return [];
}

export async function loadLabelQueue(): Promise<LabelQueueIds> {
  const snap = await getDoc(doc(getDb(), ...QUEUE_DOC));
  if (!snap.exists()) return [];
  const data = snap.data();
  const fromIds = asIdList(data?.ids);
  if (fromIds.length > 0) return Array.from(new Set(fromIds));
  return Array.from(new Set(asIdList(data?.items)));
}

export async function saveLabelQueue(ids: LabelQueueIds): Promise<void> {
  const unique = Array.from(new Set(ids));
  await setDoc(doc(getDb(), ...QUEUE_DOC), {
    ids: unique,
    items: null,
    updatedAt: Date.now(),
  });
}

export async function loadPrintedIds(): Promise<string[]> {
  const snap = await getDoc(doc(getDb(), ...DONE_DOC));
  if (!snap.exists()) return [];
  return Array.from(new Set(asIdList(snap.data()?.ids)));
}

export async function savePrintedIds(ids: string[]): Promise<void> {
  await setDoc(doc(getDb(), ...DONE_DOC), {
    ids: Array.from(new Set(ids)),
    updatedAt: Date.now(),
  });
}

/**
 * Devuelve impresos + cola a “Elegir” (limpia ambos).
 * Para reimprimir hojas que fallaron sin perder productos.
 */
export async function returnAllToChoose(): Promise<number> {
  const [queue, printed] = await Promise.all([
    loadLabelQueue(),
    loadPrintedIds(),
  ]);
  const count = new Set([...queue, ...printed]).size;
  await saveLabelQueue([]);
  await savePrintedIds([]);
  return count;
}

/** Tras confirmar impresión en papel. */
export async function markPrinted(ids: string[]): Promise<void> {
  const current = await loadPrintedIds();
  await savePrintedIds(Array.from(new Set([...current, ...ids])));
  const queue = await loadLabelQueue();
  await saveLabelQueue(queue.filter((id) => !ids.includes(id)));
}
