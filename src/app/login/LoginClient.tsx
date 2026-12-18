"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function LoginClient() {
  const { login, loading, user } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/sell");
  }, [loading, user, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");

    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      router.replace("/sell");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Correo o contraseña incorrectos";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mobile-shell" style={{ background: "#f3f4f6" }}>
      <div
        style={{
          position: "relative",
          padding: "56px 24px 40px",
          maxWidth: 560,
          margin: "0 auto",
        }}
      >
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: "0 0 auto 0",
            height: 176,
            background: "linear-gradient(180deg, #7f1d1d 0%, #450a0a 100%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ position: "relative", zIndex: 1 }}>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.28em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.7)",
            }}
          >
            Punto de venta
          </p>
          <h1
            style={{
              margin: "12px 0 0",
              fontSize: 48,
              lineHeight: 1,
              color: "#fff",
              fontFamily: "var(--font-fraunces), Georgia, serif",
            }}
          >
            PTV
          </h1>
          <p
            style={{
              margin: "12px 0 0",
              maxWidth: 320,
              fontSize: 14,
              color: "rgba(255,255,255,0.8)",
            }}
          >
            Taquilla y ventas en la palma de la mano.
          </p>
        </div>

        <div
          style={{
            position: "relative",
            zIndex: 2,
            marginTop: 64,
            borderRadius: 28,
            background: "#fff",
            padding: 24,
            boxShadow: "0 20px 50px rgba(15,23,42,0.12)",
          }}
        >
          <form onSubmit={onSubmit}>
            <label
              htmlFor="email"
              style={{
                display: "block",
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#64748b",
              }}
            >
              Correo
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="tu@negocio.com"
              style={{
                width: "100%",
                boxSizing: "border-box",
                borderRadius: 16,
                border: "1px solid #e2e8f0",
                background: "#f8fafc",
                padding: "14px 16px",
                fontSize: 16,
                color: "#0f172a",
                marginBottom: 16,
              }}
            />

            <label
              htmlFor="password"
              style={{
                display: "block",
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#64748b",
              }}
            >
              Contraseña
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              style={{
                width: "100%",
                boxSizing: "border-box",
                borderRadius: 16,
                border: "1px solid #e2e8f0",
                background: "#f8fafc",
                padding: "14px 16px",
                fontSize: 16,
                color: "#0f172a",
                marginBottom: 16,
              }}
            />

            {error ? (
              <p
                style={{
                  color: "#7f1d1d",
                  fontSize: 14,
                  marginBottom: 12,
                  wordBreak: "break-word",
                }}
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              style={{
                width: "100%",
                borderRadius: 16,
                border: "none",
                background: "#7f1d1d",
                color: "#fff",
                padding: "16px",
                fontSize: 16,
                fontWeight: 700,
                cursor: busy ? "wait" : "pointer",
                opacity: busy ? 0.6 : 1,
              }}
            >
              {busy ? "Entrando…" : "Entrar"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
