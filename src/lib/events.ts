import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { getDb } from "./firebase";
import { rowLabel, seatIdFrom } from "./format";
import type { Seat, VenueEvent } from "./types";

function mapEvent(id: string, data: DocumentData): VenueEvent {
  return {
    id,
    title: data.title,
    date: data.date,
    venueName: data.venueName,
    rows: data.rows,
    cols: data.cols,
    priceBase: data.priceBase,
    status: data.status,
    createdAt: data.createdAt ?? Date.now(),
  };
}

function mapSeat(id: string, data: DocumentData): Seat {
  return {
    id,
    row: data.row,
    number: data.number,
    status: data.status,
    saleId: data.saleId || undefined,
  };
}

export async function listEvents(): Promise<VenueEvent[]> {
  const q = query(collection(getDb(), "events"), orderBy("date", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapEvent(d.id, d.data()));
}

export async function getEvent(id: string): Promise<VenueEvent | null> {
  const snap = await getDoc(doc(getDb(), "events", id));
  if (!snap.exists()) return null;
  return mapEvent(snap.id, snap.data());
}

export async function listSeats(eventId: string): Promise<Seat[]> {
  const snap = await getDocs(collection(getDb(), "events", eventId, "seats"));
  return snap.docs
    .map((d) => mapSeat(d.id, d.data()))
    .sort((a, b) => a.row.localeCompare(b.row) || a.number - b.number);
}

export async function createEvent(input: {
  title: string;
  date: number;
  venueName: string;
  rows: number;
  cols: number;
  priceBase: number;
  status?: VenueEvent["status"];
}): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(collection(getDb(), "events"), {
    title: input.title,
    date: input.date,
    venueName: input.venueName,
    rows: input.rows,
    cols: input.cols,
    priceBase: input.priceBase,
    status: input.status ?? "on_sale",
    createdAt: now,
  });

  const batch = writeBatch(getDb());
  for (let r = 0; r < input.rows; r++) {
    const row = rowLabel(r);
    for (let c = 1; c <= input.cols; c++) {
      const id = seatIdFrom(row, c);
      const seatRef = doc(getDb(), "events", ref.id, "seats", id);
      batch.set(seatRef, {
        row,
        number: c,
        status: "free",
      });
    }
  }
  await batch.commit();
  return ref.id;
}

export async function updateEventStatus(
  id: string,
  status: VenueEvent["status"],
): Promise<void> {
  await updateDoc(doc(getDb(), "events", id), { status });
}

export async function markSeatsSold(
  eventId: string,
  seatIds: string[],
  saleId: string,
): Promise<void> {
  const batch = writeBatch(getDb());
  for (const seatId of seatIds) {
    batch.update(doc(getDb(), "events", eventId, "seats", seatId), {
      status: "sold",
      saleId,
    });
  }
  await batch.commit();
}

export async function ensureSeatDoc(
  eventId: string,
  seat: Omit<Seat, "saleId">,
): Promise<void> {
  await setDoc(doc(getDb(), "events", eventId, "seats", seat.id), seat, {
    merge: true,
  });
}
