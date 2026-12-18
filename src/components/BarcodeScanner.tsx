"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";

type Props = {
  onScan: (code: string) => void;
  onClose: () => void;
};

type BarcodeDetectorLike = {
  detect: (
    source: ImageBitmapSource,
  ) => Promise<Array<{ rawValue?: string }>>;
};

function getBarcodeDetector():
  | (new (options?: { formats?: string[] }) => BarcodeDetectorLike)
  | null {
  if (typeof window === "undefined") return null;
  const Ctor = (
    window as unknown as {
      BarcodeDetector?: new (options?: {
        formats?: string[];
      }) => BarcodeDetectorLike;
    }
  ).BarcodeDetector;
  return Ctor ?? null;
}

export function BarcodeScanner({ onScan, onClose }: Props) {
  const reactId = useId().replace(/:/g, "");
  const elementId = `scan-${reactId}`;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onScanRef = useRef(onScan);
  const handledRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("Preparando cámara…");
  const [manual, setManual] = useState("");
  const [mode, setMode] = useState<"native" | "lib" | "none">("none");

  onScanRef.current = onScan;

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let raf = 0;
    let html5:
      | { stop: () => Promise<void>; clear: () => void }
      | null = null;

    function finish(code: string) {
      const value = code.trim();
      if (!value || handledRef.current || cancelled) return;
      handledRef.current = true;
      onScanRef.current(value);
    }

    async function startNative(): Promise<boolean> {
      const Detector = getBarcodeDetector();
      const video = videoRef.current;
      if (!Detector || !video) return false;

      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      video.muted = true;
      await video.play();

      const detector = new Detector({
        formats: [
          "ean_13",
          "ean_8",
          "upc_a",
          "upc_e",
          "code_128",
          "code_39",
          "codabar",
          "itf",
          "qr_code",
        ],
      });

      const tick = async () => {
        if (cancelled || handledRef.current) return;
        try {
          if (video.readyState >= 2) {
            const codes = await detector.detect(video);
            const value = codes[0]?.rawValue;
            if (value) {
              finish(value);
              return;
            }
          }
        } catch {
          // sigue intentando
        }
        raf = window.requestAnimationFrame(() => {
          void tick();
        });
      };

      setMode("native");
      setStatus("Apunta al código de barras");
      void tick();
      return true;
    }

    async function startHtml5(): Promise<void> {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      if (!hostRef.current || cancelled) return;

      const { Html5Qrcode } = await import("html5-qrcode");
      const instance = new Html5Qrcode(elementId, false);
      html5 = instance;

      const onSuccess = (decoded: string) => finish(decoded);

      try {
        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 120 } },
          onSuccess,
          () => undefined,
        );
      } catch {
        const cams = await Html5Qrcode.getCameras();
        if (!cams.length) {
          throw new Error("No se encontró cámara en este dispositivo.");
        }
        await instance.start(
          cams[0].id,
          { fps: 10, qrbox: { width: 250, height: 120 } },
          onSuccess,
          () => undefined,
        );
      }

      if (!cancelled) {
        setMode("lib");
        setStatus("Apunta al código de barras");
      }
    }

    async function start() {
      try {
        if (!window.isSecureContext) {
          throw new Error(
            "La cámara necesita HTTPS. Abre la app desde el enlace de Vercel.",
          );
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Este navegador no permite cámara. Escribe el código abajo.",
          );
        }

        let ok = false;
        try {
          ok = await startNative();
        } catch {
          ok = false;
        }

        if (!ok && !cancelled) {
          await startHtml5();
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setMode("none");
        if (/NotAllowed|Permission|denied/i.test(msg)) {
          setError(
            "Permiso de cámara denegado. En Safari: aA → Sitio web → Cámara → Permitir.",
          );
        } else if (/NotFound|DevicesNotFound/i.test(msg)) {
          setError("No hay cámara. Escribe el código abajo.");
        } else {
          setError(msg || "No se pudo iniciar el escáner.");
        }
        setStatus("Usa el campo de abajo");
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      if (html5) {
        void html5.stop().catch(() => undefined);
      }
    };
  }, [elementId]);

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
          <div className="relative min-h-[240px] overflow-hidden rounded-2xl bg-ink">
            <video
              ref={videoRef}
              className={`absolute inset-0 h-full w-full object-cover ${
                mode === "native" ? "block" : "hidden"
              }`}
              playsInline
              muted
              autoPlay
            />
            <div
              ref={hostRef}
              id={elementId}
              className={`min-h-[240px] ${mode === "lib" ? "block" : "hidden"}`}
            />
            {mode === "none" && !error ? (
              <div className="flex min-h-[240px] items-center justify-center px-4 text-center text-sm text-white/80">
                {status}
              </div>
            ) : null}
          </div>

          <p className={`mt-3 text-sm ${error ? "text-accent" : "text-ink-muted"}`}>
            {error ?? status}
          </p>

          <form onSubmit={submitManual} className="mt-4 flex gap-2">
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Escribe o pega el código…"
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
