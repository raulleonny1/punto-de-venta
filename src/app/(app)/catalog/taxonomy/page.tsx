"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  createAttribute,
  createCategory,
  deleteAttribute,
  deleteCategory,
  listAttributes,
  listCategories,
  updateAttribute,
  updateCategory,
} from "@/lib/catalog";
import { firebaseErrorMessage } from "@/lib/firebaseErrors";
import type { CatalogAttribute, Category } from "@/lib/types";

type Tab = "categories" | "color" | "size";

export default function TaxonomyPage() {
  const { isAdmin, canCharge, profile, loading: authLoading } = useAuth();
  const canEditCatalog = isAdmin || canCharge;
  const [tab, setTab] = useState<Tab>("categories");
  const [categories, setCategories] = useState<Category[]>([]);
  const [attributes, setAttributes] = useState<CatalogAttribute[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === "categories") {
        setCategories(await listCategories());
      } else {
        setAttributes(await listAttributes(tab));
      }
    } catch (err) {
      setError(firebaseErrorMessage(err, "No se pudo cargar."));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    setEditingId(null);
    setEditName("");
    void refresh();
  }, [refresh]);

  if (authLoading) {
    return <p className="px-5 pt-10 text-sm text-ink-muted">Cargando…</p>;
  }

  if (!canEditCatalog) {
    return (
      <div className="px-5 pt-10 text-sm text-ink-muted">
        <p>No puedes gestionar categorías con este usuario.</p>
        <p className="mt-2">
          Rol actual: <strong>{profile?.role ?? "sin rol"}</strong>.
        </p>
      </div>
    );
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      if (tab === "categories") {
        await createCategory(value);
      } else {
        await createAttribute(tab, value);
      }
      setName("");
      await refresh();
    } catch (err) {
      setError(firebaseErrorMessage(err, "No se pudo guardar."));
    } finally {
      setBusy(false);
    }
  }

  function startEdit(id: string, currentName: string) {
    setEditingId(id);
    setEditName(currentName);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
  }

  async function saveEdit() {
    const value = editName.trim();
    if (!editingId || !value) return;
    setSavingEdit(true);
    setError(null);
    try {
      if (tab === "categories") {
        await updateCategory(editingId, { name: value });
      } else {
        await updateAttribute(editingId, { name: value });
      }
      cancelEdit();
      await refresh();
    } catch (err) {
      setError(firebaseErrorMessage(err, "No se pudo guardar el nombre."));
    } finally {
      setSavingEdit(false);
    }
  }

  async function toggleCategory(item: Category) {
    await updateCategory(item.id, { active: !item.active });
    await refresh();
  }

  async function toggleAttribute(item: CatalogAttribute) {
    await updateAttribute(item.id, { active: !item.active });
    await refresh();
  }

  async function removeCategory(id: string) {
    if (!confirm("¿Eliminar esta categoría?")) return;
    await deleteCategory(id);
    if (editingId === id) cancelEdit();
    await refresh();
  }

  async function removeAttribute(id: string) {
    if (!confirm("¿Eliminar este atributo?")) return;
    await deleteAttribute(id);
    if (editingId === id) cancelEdit();
    await refresh();
  }

  const title =
    tab === "categories" ? "Categorías" : tab === "color" ? "Colores" : "Medidas";

  return (
    <div className="px-5 pt-8">
      <header className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Catálogo
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">Clasificación</h1>
      </header>

      <div className="mb-5 grid grid-cols-3 gap-2">
        {(
          [
            ["categories", "Categorías"],
            ["color", "Colores"],
            ["size", "Medidas"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-2xl py-3 text-sm font-semibold ${
              tab === value ? "bg-accent text-white" : "bg-bg-elevated text-ink-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form
        onSubmit={onCreate}
        className="mb-5 flex gap-2 rounded-3xl border border-line bg-bg-elevated p-3"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Nueva ${title.slice(0, -1).toLowerCase()}…`}
          className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
        />
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-50"
        >
          {busy ? "…" : "Añadir"}
        </button>
      </form>

      {error ? <p className="mb-3 text-sm text-accent">{error}</p> : null}

      {loading ? (
        <p className="text-ink-muted">Cargando…</p>
      ) : tab === "categories" ? (
        <ul className="space-y-2">
          {categories.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-line bg-bg-elevated px-4 py-3"
            >
              {editingId === item.id ? (
                <div className="space-y-3">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
                    autoFocus
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingEdit || !editName.trim()}
                      onClick={() => void saveEdit()}
                      className="rounded-xl bg-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {savingEdit ? "Guardando…" : "Guardar"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="rounded-xl bg-bg px-3 py-2 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{item.name}</p>
                    <p className="text-xs text-ink-muted">
                      {item.active ? "Activa" : "Inactiva"}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(item.id, item.name)}
                      className="rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleCategory(item)}
                      className="rounded-xl bg-bg px-3 py-2 text-xs font-bold"
                    >
                      {item.active ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeCategory(item.id)}
                      className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-bold text-accent"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
          {categories.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">
              Aún no hay categorías.
            </p>
          ) : null}
        </ul>
      ) : (
        <ul className="space-y-2">
          {attributes.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-line bg-bg-elevated px-4 py-3"
            >
              {editingId === item.id ? (
                <div className="space-y-3">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none ring-accent focus:ring-2"
                    autoFocus
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingEdit || !editName.trim()}
                      onClick={() => void saveEdit()}
                      className="rounded-xl bg-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {savingEdit ? "Guardando…" : "Guardar"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="rounded-xl bg-bg px-3 py-2 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{item.name}</p>
                    <p className="text-xs text-ink-muted">
                      {item.active ? "Activo" : "Inactivo"}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(item.id, item.name)}
                      className="rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleAttribute(item)}
                      className="rounded-xl bg-bg px-3 py-2 text-xs font-bold"
                    >
                      {item.active ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeAttribute(item.id)}
                      className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-bold text-accent"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
          {attributes.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">
              Aún no hay {tab === "color" ? "colores" : "medidas"}.
            </p>
          ) : null}
        </ul>
      )}
    </div>
  );
}
