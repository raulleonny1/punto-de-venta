"use client";

import type { Seat } from "@/lib/types";

type Props = {
  seats: Seat[];
  rows: number;
  cols: number;
  selected: string[];
  onToggle: (seat: Seat) => void;
};

export function SeatMap({ seats, rows, cols, selected, onToggle }: Props) {
  const byId = new Map(seats.map((s) => [s.id, s]));
  const rowLetters = Array.from({ length: rows }, (_, i) =>
    String.fromCharCode(65 + i),
  );

  return (
    <div className="animate-rise space-y-4">
      <div className="stage-curtain mx-auto h-3 w-[78%] rounded-full shadow-sm" />
      <p className="text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
        Escenario
      </p>

      <div className="overflow-x-auto pb-2">
        <div
          className="mx-auto grid gap-2"
          style={{
            gridTemplateColumns: `1.4rem repeat(${cols}, minmax(2.25rem, 1fr))`,
            minWidth: Math.max(280, cols * 44),
          }}
        >
          <div />
          {Array.from({ length: cols }, (_, i) => (
            <div
              key={`h-${i}`}
              className="text-center text-[10px] font-semibold text-ink-muted md:text-xs"
            >
              {i + 1}
            </div>
          ))}

          {rowLetters.map((row) => (
            <div key={row} className="contents">
              <div className="flex items-center justify-center text-xs font-bold text-ink md:text-sm">
                {row}
              </div>
              {Array.from({ length: cols }, (_, i) => {
                const id = `${row}${i + 1}`;
                const seat = byId.get(id) ?? {
                  id,
                  row,
                  number: i + 1,
                  status: "free" as const,
                };
                const isSelected = selected.includes(id);
                const sold = seat.status === "sold";
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={sold}
                    onClick={() => onToggle(seat)}
                    className={`h-9 rounded-md text-[10px] font-bold transition md:h-11 md:text-xs ${
                      sold
                        ? "cursor-not-allowed bg-seat-sold text-ink-muted"
                        : isSelected
                          ? "animate-seat bg-accent text-white"
                          : "bg-ink text-white/90 active:scale-95"
                    }`}
                    aria-label={`Asiento ${id}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 text-xs text-ink-muted">
        <Legend color="bg-ink" label="Libre" />
        <Legend color="bg-accent" label="Elegido" />
        <Legend color="bg-seat-sold" label="Vendido" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
      {label}
    </span>
  );
}
