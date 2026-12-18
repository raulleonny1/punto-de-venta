"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function MorePage() {
  const { profile, isAdmin, logout } = useAuth();
  const router = useRouter();

  const roleLabel =
    profile?.role === "admin"
      ? "Administrador"
      : profile?.role === "seller"
        ? "Vendedor"
        : "Cajero";

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Cuenta
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">Más</h1>
      </header>

      <div className="animate-rise mb-6 rounded-3xl border border-line bg-bg-elevated p-5">
        <p className="font-display text-2xl text-ink">{profile?.name}</p>
        <p className="mt-1 text-sm text-ink-muted">{profile?.email}</p>
        <p className="mt-3 inline-flex rounded-full bg-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
          {roleLabel}
        </p>
      </div>

      <ul className="animate-rise space-y-2">
        <li>
          <Link
            href="/sales"
            className="block rounded-2xl bg-bg-elevated px-4 py-4 font-semibold text-ink"
          >
            Historial de ventas
          </Link>
        </li>
        {isAdmin ? (
          <li>
            <Link
              href="/catalog/taxonomy"
              className="block rounded-2xl bg-bg-elevated px-4 py-4 font-semibold text-ink"
            >
              Categorías, colores y medidas
            </Link>
          </li>
        ) : null}
        {isAdmin ? (
          <li>
            <Link
              href="/labels"
              className="block rounded-2xl border border-accent/30 bg-accent-soft px-4 py-4 font-semibold text-accent"
            >
              Imprimir etiquetas A4
            </Link>
          </li>
        ) : null}
        {isAdmin ? (
          <li>
            <Link
              href="/settings"
              className="block rounded-2xl bg-bg-elevated px-4 py-4 font-semibold text-ink"
            >
              Configuración y usuarios
            </Link>
          </li>
        ) : null}
        <li>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
            className="w-full rounded-2xl bg-accent-soft px-4 py-4 text-left font-semibold text-accent"
          >
            Cerrar sesión
          </button>
        </li>
      </ul>
    </div>
  );
}
