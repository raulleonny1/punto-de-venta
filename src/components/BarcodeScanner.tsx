"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Props = {
  onScan: (code: string) => void;
  onClose: () => void;
};

export function BarcodeScanner({ onScan, onClose }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onScanRef = useRef(onScan);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [manual, setManual] = useState("");

  onScanRef.current = onScan;

  useEffect(() => {
    let cancelled = false;
    let scanner: {
      stop: () => Promise<void>;
      clear: () => void;
      isScanning?: boolean;
    } | null = null;

    async function start() {
      // Esperar a que el nodo exista en el DOM
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const host = hostRef.current;
      if (!host || cancelled) return;

      const elementId = host.id;
      if (!elementId) return;

      try {
        if (!window.isSecureContext) {
          throw new Error(
            "La cámara solo funciona en HTTPS. Abre la app desde el enlace de Vercel.",
          );
        }

        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          "html5-qrcode"
        );
        if (cancelled) return;

        const instance = new Html5Qrcode(elementId, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });
        scanner = instance;

        const config = {
          fps: 8,
          qrbox: (viewW: number, viewH: number) => ({
            width: Math.min(280, Math.floor(viewW * 0.85)),
            height: Math.min(140, Math.floor(viewH * 0.35)),
          }),
          aspectRatio: 1.777,
          disableFlip: false,
        };

        const onSuccess = (decoded: string) => {
          const value = decoded.trim();
          if (!value) return;
          onScanRef.current(value);
          void instance.stop().catch(() => undefined);
        };

        // Cámara trasera primero; si falla, cualquier cámara disponible
        try {
          await instance.start(
            { facingMode: { ideal: "environment" } },
            config,
            onSuccess,
            () => undefined,
          );
        } catch {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras.length) {
            throw new Error("No se encontró ninguna cámara en este dispositivo.");
          }
          await instance.start(
            cameras[cameras.length - 1].id,
            config,
            onSuccess,
            () => undefined,
          );
        }

        if (!cancelled) {
          setReady(true);
          setError(null);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (/NotAllowed|Permission|denied/i.test(msg)) {
          setError(
            "Permiso de cámara denegado. Actívalo en Ajustes del navegador o escribe el código abajo.",
          );
        } else if (/NotFound|DevicesNotFound|no.*cámara/i.test(msg)) {
          setError(
            "No hay cámara disponible. Escribe el código de barras abajo.",
          );
        } else if (/secure|https/i.test(msg)) {
          setError(msg);
        } else {
          setError(
            "No se pudo abrir la cámara. Escribe el código abajo o prueba en Safari/Chrome.",
          );
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (scanner) {
        void scanner
          .stop()
          .then(() => scanner?.clear())
          .catch(() => undefined);
      }
    };
  }, []);

  function submitManual(e: FormEvent) {
    e.preventDefault();
    const value = manual.trim();
    if (!value) return;
    onScanRef.current(value);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-4 md:items-center">
      <div className="shell-panel animate-rise w-full overflow-hidden rounded-3xl bg-bg-elevated shadow-2xl">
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
            ref={hostRef}
            id="ptv-barcode-scanner"
            className={`min-h-[220px] overflow-hidden rounded-2xl bg-ink ${
              ready ? "animate-scan" : ""
            }`}
          />
          {error ? (
            <p className="mt-3 text-sm text-accent">{error}</p>
          ) : (
            <p className="mt-3 text-sm text-ink-muted">
              {ready
                ? "Apunta al código de barras."
                : "Abriendo cámara…"}
            </p>
          )}

          <form onSubmit={submitManual} className="mt-4 flex gap-2">
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              inputMode="numeric"
              placeholder="O escribe el código…"
              className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 py-3 text-base outline-none ring-accent focus:ring-2"
            />
            <button
              type="submit"
              disabled={!manual.trim()}
              className="rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-50"
            >
              OK
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
