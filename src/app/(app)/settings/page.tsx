"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { useCurrency } from "@/context/CurrencyContext";
import { getDb, getFirebaseAuth } from "@/lib/firebase";
import { slimHeavyProductImages } from "@/lib/products";
import type { AppCurrency } from "@/lib/currency";
import type { AppUser, UserRole } from "@/lib/types";

export default function SettingsPage() {
  const { isAdmin, profile } = useAuth();
  const { currency, options, setCurrency } = useCurrency();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("cashier");
  const [busy, setBusy] = useState(false);
  const [slimBusy, setSlimBusy] = useState(false);
  const [currencyBusy, setCurrencyBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const snap = await getDocs(
      query(collection(getDb(), "users"), orderBy("createdAt", "desc")),
    );
    setUsers(
      snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          email: data.email,
          name: data.name,
          role: data.role,
          createdAt: data.createdAt,
        };
      }),
    );
  }

  useEffect(() => {
    if (!isAdmin) return;
    void refresh().catch(() => setUsers([]));
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <p className="px-5 pt-10 text-sm text-ink-muted">
        Solo administradores pueden ver configuración.
      </p>
    );
  }

  async function onCreateUser(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const cred = await createUserWithEmailAndPassword(
        getFirebaseAuth(),
        email.trim(),
        password,
      );
      await updateProfile(cred.user, { displayName: name.trim() });
      await setDoc(doc(getDb(), "users", cred.user.uid), {
        uid: cred.user.uid,
        email: email.trim(),
        name: name.trim(),
        role,
        createdAt: Date.now(),
      });
      setMessage(
        "Usuario creado. Nota: Firebase te deja logueado como el nuevo usuario; vuelve a entrar con tu cuenta admin.",
      );
      setName("");
      setEmail("");
      setPassword("");
      await refresh();
    } catch {
      setError("No se pudo crear el usuario. Revisa Auth en Firebase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Admin
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">Configuración</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Sesión actual: {profile?.email}
        </p>
      </header>

      <div className="animate-rise mb-8 rounded-3xl border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-2xl text-ink">Moneda</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Cambia el signo en precios, caja, ventas y etiquetas.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {options.map((opt) => (
            <button
              key={opt.code}
              type="button"
              disabled={currencyBusy}
              onClick={() => {
                setCurrencyBusy(true);
                setError(null);
                setMessage(null);
                void setCurrency(opt.code as AppCurrency)
                  .then(() =>
                    setMessage(`Moneda actualizada a ${opt.label}.`),
                  )
                  .catch(() =>
                    setError(
                      "No se pudo guardar la moneda. Publica firestore.rules (settings).",
                    ),
                  )
                  .finally(() => setCurrencyBusy(false));
              }}
              className={`rounded-2xl py-3 text-sm font-semibold disabled:opacity-60 ${
                currency === opt.code
                  ? "bg-accent text-white"
                  : "bg-bg text-ink-muted"
              }`}
            >
              {opt.symbol}
              <span className="mt-1 block text-[11px] font-bold uppercase tracking-wide">
                {opt.code}
              </span>
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={onCreateUser}
        className="animate-rise mb-8 space-y-3 rounded-3xl border border-line bg-bg-elevated p-4"
      >
        <h2 className="font-display text-2xl text-ink">Nuevo usuario</h2>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre"
          className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
        />
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Correo"
          className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
        />
        <input
          required
          type="password"
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña (mín. 6)"
          className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
        />
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setRole("seller")}
            className={`rounded-2xl py-3 text-sm font-semibold ${
              role === "seller" ? "bg-accent text-white" : "bg-bg text-ink-muted"
            }`}
          >
            Vendedor
          </button>
          <button
            type="button"
            onClick={() => setRole("cashier")}
            className={`rounded-2xl py-3 text-sm font-semibold ${
              role === "cashier" ? "bg-accent text-white" : "bg-bg text-ink-muted"
            }`}
          >
            Cajero
          </button>
          <button
            type="button"
            onClick={() => setRole("admin")}
            className={`rounded-2xl py-3 text-sm font-semibold ${
              role === "admin" ? "bg-accent text-white" : "bg-bg text-ink-muted"
            }`}
          >
            Admin
          </button>
        </div>
        {error ? <p className="text-sm text-accent">{error}</p> : null}
        {message ? <p className="text-sm text-ink-muted">{message}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-2xl bg-ink py-3.5 font-bold text-white disabled:opacity-60"
        >
          {busy ? "Creando…" : "Crear usuario"}
        </button>
      </form>

      <div className="mb-8 rounded-3xl border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-2xl text-ink">Acelerar catálogo</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Si Vender o Catálogo van lentos, esto reduce fotos pesadas a
          miniaturas. Puede tardar un minuto la primera vez.
        </p>
        <button
          type="button"
          disabled={slimBusy}
          onClick={() => {
            setSlimBusy(true);
            setMessage(null);
            setError(null);
            void slimHeavyProductImages()
              .then((n) =>
                setMessage(
                  n > 0
                    ? `Listo: se optimizaron ${n} producto(s).`
                    : "No había fotos pesadas que limpiar.",
                ),
              )
              .catch(() =>
                setError("No se pudo optimizar. Revisa reglas de Firebase."),
              )
              .finally(() => setSlimBusy(false));
          }}
          className="mt-4 w-full rounded-2xl bg-accent py-3.5 font-bold text-white disabled:opacity-60"
        >
          {slimBusy ? "Optimizando…" : "Optimizar fotos del catálogo"}
        </button>
      </div>

      <h2 className="mb-3 font-display text-2xl text-ink">Usuarios</h2>
      <ul className="space-y-2">
        {users.map((u) => (
          <li
            key={u.uid}
            className="rounded-2xl border border-line bg-bg-elevated px-4 py-3"
          >
            <p className="font-semibold text-ink">{u.name}</p>
            <p className="text-xs text-ink-muted">
              {u.email} ·{" "}
              {u.role === "admin"
                ? "Admin"
                : u.role === "seller"
                  ? "Vendedor"
                  : "Cajero"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
