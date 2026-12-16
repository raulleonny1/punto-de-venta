"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatDateTime, formatMoney } from "@/lib/format";
import { createEvent, listEvents } from "@/lib/events";
import type { VenueEvent } from "@/lib/types";

export default function EventsPage() {
  const { isAdmin } = useAuth();
  const [events, setEvents] = useState<VenueEvent[]>([]);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [venueName, setVenueName] = useState("Auditorio principal");
  const [date, setDate] = useState("");
  const [rows, setRows] = useState("6");
  const [cols, setCols] = useState("10");
  const [priceBase, setPriceBase] = useState("150");

  async function refresh() {
    const data = await listEvents();
    setEvents(data);
  }

  useEffect(() => {
    void refresh().catch(() => setEvents([]));
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createEvent({
        title: title.trim(),
        venueName: venueName.trim(),
        date: new Date(date).getTime(),
        rows: Number(rows),
        cols: Number(cols),
        priceBase: Number(priceBase),
        status: "on_sale",
      });
      setCreating(false);
      setTitle("");
      await refresh();
    } catch {
      setError("No se pudo crear el evento");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-6 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
            Auditorio
          </p>
          <h1 className="mt-1 font-display text-4xl text-ink">Eventos</h1>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="rounded-2xl bg-accent px-4 py-3 text-sm font-bold text-white"
          >
            {creating ? "Cerrar" : "+ Nuevo"}
          </button>
        ) : null}
      </header>

      {creating ? (
        <form
          onSubmit={onCreate}
          className="animate-rise mb-6 space-y-3 rounded-3xl border border-line bg-bg-elevated p-4"
        >
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nombre del evento"
            className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
          />
          <input
            required
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            placeholder="Sala / venue"
            className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
          />
          <input
            required
            type="datetime-local"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              inputMode="numeric"
              value={rows}
              onChange={(e) => setRows(e.target.value)}
              placeholder="Filas"
              className="rounded-2xl border border-line bg-bg px-3 py-3 outline-none ring-accent focus:ring-2"
            />
            <input
              required
              inputMode="numeric"
              value={cols}
              onChange={(e) => setCols(e.target.value)}
              placeholder="Columnas"
              className="rounded-2xl border border-line bg-bg px-3 py-3 outline-none ring-accent focus:ring-2"
            />
            <input
              required
              inputMode="decimal"
              value={priceBase}
              onChange={(e) => setPriceBase(e.target.value)}
              placeholder="Precio"
              className="rounded-2xl border border-line bg-bg px-3 py-3 outline-none ring-accent focus:ring-2"
            />
          </div>
          {error ? <p className="text-sm text-accent">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-ink py-3.5 font-bold text-white disabled:opacity-60"
          >
            {busy ? "Creando mapa…" : "Crear función"}
          </button>
        </form>
      ) : null}

      <ul className="animate-rise space-y-3">
        {events.map((event) => (
          <li key={event.id}>
            <Link
              href={`/events/${event.id}`}
              className="block rounded-3xl border border-line bg-bg-elevated p-4 transition active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl text-ink">{event.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {event.venueName} · {formatDateTime(event.date)}
                  </p>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-accent">
                    {event.status === "on_sale"
                      ? "En venta"
                      : event.status === "closed"
                        ? "Cerrado"
                        : "Borrador"}
                  </p>
                </div>
                <p className="font-display text-xl text-ink">
                  {formatMoney(event.priceBase)}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {events.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          No hay funciones. Crea la primera desde aquí.
        </p>
      ) : null}
    </div>
  );
}
