"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CartSheet } from "@/components/CartSheet";
import { SeatMap } from "@/components/SeatMap";
import { useCart } from "@/context/CartContext";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getEvent, listSeats } from "@/lib/events";
import type { Seat, VenueEvent } from "@/lib/types";

export default function EventDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addTicket, count, total, items, remove, itemKey } = useCart();
  const [event, setEvent] = useState<VenueEvent | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const ev = await getEvent(params.id);
        if (!ev) {
          setError("Evento no encontrado");
          return;
        }
        setEvent(ev);
        const seatList = await listSeats(params.id);
        setSeats(seatList);
      } catch {
        setError("No se pudo cargar el evento");
      }
    }
    void load();
  }, [params.id]);

  const selectedInCart = useMemo(
    () =>
      items.flatMap((i) =>
        i.kind === "ticket" && i.eventId === params.id ? [i.seatId] : [],
      ),
    [items, params.id],
  );

  useEffect(() => {
    setSelected(selectedInCart);
  }, [selectedInCart]);

  function toggleSeat(seat: Seat) {
    if (!event || seat.status === "sold") return;
    const already = selected.includes(seat.id);
    if (already) {
      const key = itemKey({
        kind: "ticket",
        eventId: event.id,
        eventTitle: event.title,
        seatId: seat.id,
        label: seat.id,
        price: event.priceBase,
        qty: 1,
      });
      remove(key);
      setSelected((prev) => prev.filter((id) => id !== seat.id));
      return;
    }
    addTicket({
      eventId: event.id,
      eventTitle: event.title,
      seatId: seat.id,
      label: seat.id,
      price: event.priceBase,
    });
    setSelected((prev) => [...prev, seat.id]);
  }

  if (error) {
    return <p className="px-5 pt-10 text-accent">{error}</p>;
  }
  if (!event) {
    return <p className="px-5 pt-10 text-ink-muted">Cargando mapa…</p>;
  }

  return (
    <div className="px-5 pt-8">
      <button
        type="button"
        onClick={() => router.push("/events")}
        className="mb-3 text-sm font-semibold text-ink-muted"
      >
        ← Eventos
      </button>

      <header className="animate-rise mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          {event.venueName}
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">{event.title}</h1>
        <p className="mt-2 text-sm text-ink-muted">
          {formatDateTime(event.date)} · {formatMoney(event.priceBase)} / asiento
        </p>
      </header>

      <SeatMap
        seats={seats}
        rows={event.rows}
        cols={event.cols}
        selected={selected}
        onToggle={toggleSeat}
      />

      {count > 0 ? (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="shell-dock fixed bottom-[5.5rem] left-1/2 z-30 flex -translate-x-1/2 items-center justify-between rounded-2xl bg-accent px-5 py-4 text-white shadow-lg shadow-accent/30 md:bottom-[6.5rem] md:py-5"
        >
          <span className="font-semibold">
            {selected.length} asiento{selected.length === 1 ? "" : "s"}
          </span>
          <span className="font-display text-xl">{formatMoney(total)}</span>
        </button>
      ) : null}

      <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
