"use client";

type Props = {
  code: string;
  onClose: () => void;
};

export function TicketCodeModal({ code, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-5">
      <div className="w-full max-w-[390px] rounded-3xl bg-bg-elevated p-6 text-center shadow-2xl md:max-w-[480px] md:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Número para caja
        </p>
        <p className="mt-4 font-mono text-5xl font-bold tracking-[0.12em] text-accent md:text-6xl">
          {code}
        </p>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">
          Di este número en caja. Al ingresarlo saldrán los productos a cobrar.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-2xl bg-accent py-4 text-base font-bold text-white"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
