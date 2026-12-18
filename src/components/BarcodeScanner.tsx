"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  onScan: (code: string) => void;
  onClose: () => void;
};

export function BarcodeScanner({ onScan, onClose }: Props) {
  const regionId = useRef(`scanner-${Math.random().toString(36).slice(2)}`);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null;
    let cancelled = false;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const instance = new Html5Qrcode(regionId.current);
        scanner = instance;
        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 140 } },
          (decoded) => {
            onScan(decoded);
            void instance.stop().catch(() => undefined);
          },
          () => undefined,
        );
        if (!cancelled) setReady(true);
      } catch {
        if (!cancelled) {
          setError("No se pudo abrir la cámara. Usa numeración manual.");
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (scanner) {
        void scanner.stop().then(() => scanner?.clear()).catch(() => undefined);
      }
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-4 md:items-center">
      <div className="shell-fixed animate-rise w-full overflow-hidden rounded-3xl bg-bg-elevated shadow-2xl md:max-w-[560px]">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-display text-xl text-ink">Escanear código</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm font-semibold text-ink-muted"
          >
            Cerrar
          </button>
        </div>
        <div className="p-4">
          <div
            id={regionId.current}
            className={`overflow-hidden rounded-2xl bg-ink ${ready ? "animate-scan" : ""}`}
          />
          {error ? (
            <p className="mt-3 text-sm text-accent">{error}</p>
          ) : (
            <p className="mt-3 text-sm text-ink-muted">
              Apunta al código de barras. También puedes escribir el número.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
