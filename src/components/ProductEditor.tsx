"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { useAuth } from "@/context/AuthContext";
import { listAttributes, listCategories } from "@/lib/catalog";
import { firebaseErrorMessage } from "@/lib/firebaseErrors";
import {
  compressProductImage,
  productImageSrc,
} from "@/lib/productImages";
import {
  createProduct,
  getNextProductCode,
  updateProduct,
} from "@/lib/products";
import type { CatalogAttribute, Category, Product } from "@/lib/types";

type Props =
  | { mode: "create"; product?: undefined }
  | { mode: "edit"; product: Product };

const fieldClass =
  "w-full rounded-2xl border border-line bg-bg-elevated px-4 py-3.5 outline-none ring-accent focus:ring-2";

export function ProductEditor(props: Props) {
  const { loading, profile, isAdmin, canCharge } = useAuth();
  const router = useRouter();
  const existing = props.mode === "edit" ? props.product : null;
  const isCreate = props.mode === "create";
  const canEditCatalog = isAdmin || canCharge;

  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [priceNormal, setPriceNormal] = useState(
    existing?.priceNormal?.toString() ?? "",
  );
  const [price, setPrice] = useState(existing?.price?.toString() ?? "");
  const [stock, setStock] = useState(existing?.stock?.toString() ?? "0");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? "");
  const [color, setColor] = useState(existing?.color ?? "");
  const [size, setSize] = useState(existing?.size ?? "");
  const [codeMode, setCodeMode] = useState<"barcode" | "sku">(
    existing?.barcode ? "barcode" : "sku",
  );
  const [code, setCode] = useState(existing?.barcode || existing?.sku || "");
  const [codeManual, setCodeManual] = useState(!isCreate);
  const [active, setActive] = useState(existing?.active ?? true);
  const [imageThumb, setImageThumb] = useState(
    productImageSrc(existing ?? {}) ?? "",
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState(
    productImageSrc(existing ?? {}) ?? "",
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [colors, setColors] = useState<CatalogAttribute[]>([]);
  const [sizes, setSizes] = useState<CatalogAttribute[]>([]);

  const fillNextCode = useCallback(async (kind: "barcode" | "sku") => {
    setGenerating(true);
    try {
      const next = await getNextProductCode(kind);
      setCode(next);
      setCodeManual(false);
    } catch {
      setError("No se pudo generar el siguiente número");
    } finally {
      setGenerating(false);
    }
  }, []);

  useEffect(() => {
    if (!isCreate || codeManual) return;
    void fillNextCode(codeMode);
  }, [isCreate, codeMode, codeManual, fillNextCode]);

  useEffect(() => {
    void Promise.all([
      listCategories(true),
      listAttributes("color", true),
      listAttributes("size", true),
    ])
      .then(([cats, cols, szs]) => {
        setCategories(cats);
        setColors(cols);
        setSizes(szs);
      })
      .catch(() => undefined);
  }, []);

  if (loading) {
    return <p className="px-5 pt-10 text-sm text-ink-muted">Cargando…</p>;
  }

  if (!canEditCatalog) {
    return (
      <div className="px-5 pt-10 text-sm text-ink-muted">
        <p>Tu usuario no puede editar productos.</p>
        <p className="mt-2">
          Rol actual: <strong>{profile?.role ?? "sin rol"}</strong>. Debe ser{" "}
          <strong>admin</strong> o <strong>cashier</strong> en Firestore → users.
        </p>
      </div>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      let finalCode = code.trim();
      if (!finalCode) {
        finalCode = await getNextProductCode(codeMode);
      }

      const salePrice = Number(price);
      const normalRaw = priceNormal.trim();
      const normalPrice = normalRaw === "" ? undefined : Number(normalRaw);

      if (!name.trim() || Number.isNaN(salePrice)) {
        setError("Nombre y precio de ahorro son obligatorios");
        setBusy(false);
        return;
      }
      if (normalPrice !== undefined && Number.isNaN(normalPrice)) {
        setError("El precio normal no es válido");
        setBusy(false);
        return;
      }
      if (normalPrice !== undefined && normalPrice < salePrice) {
        setError("El precio normal debe ser mayor o igual al de ahorro");
        setBusy(false);
        return;
      }

      const selectedCategory = categories.find((c) => c.id === categoryId);
      const desc = description.trim();

      const payload = {
        name: name.trim(),
        description: desc || undefined,
        price: salePrice,
        priceNormal: normalPrice,
        stock: Number(stock),
        barcode: codeMode === "barcode" ? finalCode : undefined,
        sku: codeMode === "sku" ? finalCode : undefined,
        categoryId: categoryId || undefined,
        categoryName: selectedCategory?.name,
        color: color.trim() || undefined,
        size: size.trim() || undefined,
        active,
      };

      let nextThumb = imageThumb || undefined;
      if (imageFile) {
        nextThumb = await compressProductImage(imageFile);
      }

      if (props.mode === "create") {
        await createProduct({ ...payload, imageThumb: nextThumb });
      } else {
        await updateProduct(props.product.id, {
          ...payload,
          imageThumb: nextThumb,
        });
      }
      router.replace("/catalog");
      router.refresh();
    } catch (err) {
      setError(firebaseErrorMessage(err, "No se pudo guardar el producto."));
    } finally {
      setBusy(false);
    }
  }

  function onPickImage(file: File | null) {
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setError(null);
  }

  return (
    <div className="px-5 pt-8">
      <header className="animate-rise mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ink-muted">
          Producto
        </p>
        <h1 className="mt-1 font-display text-4xl text-ink">
          {isCreate ? "Registrar" : "Editar"}
        </h1>
      </header>

      <form onSubmit={onSubmit} className="animate-rise space-y-4">
        <Field label="Foto">
          <div className="overflow-hidden rounded-3xl border border-line bg-bg-elevated">
            {imagePreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imagePreview}
                alt="Vista previa del producto"
                className="h-48 w-full object-cover"
              />
            ) : (
              <div className="flex h-40 items-center justify-center text-sm text-ink-muted">
                Sin foto todavía
              </div>
            )}
            <div className="flex gap-2 border-t border-line p-3">
              <label className="flex-1 cursor-pointer rounded-2xl bg-ink px-4 py-3 text-center text-sm font-bold text-white">
                {imagePreview ? "Cambiar foto" : "Subir foto"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => onPickImage(e.target.files?.[0] ?? null)}
                />
              </label>
              {imagePreview ? (
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview("");
                    setImageThumb("");
                  }}
                  className="rounded-2xl bg-bg px-4 py-3 text-sm font-semibold text-ink-muted"
                >
                  Quitar
                </button>
              ) : null}
            </div>
          </div>
        </Field>

        <Field label="Nombre">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={fieldClass}
            placeholder="Camiseta básica"
          />
        </Field>

        <Field label="Descripción">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className={`${fieldClass} resize-y`}
            placeholder="Material, detalle, talla, notas para el vendedor…"
          />
        </Field>

        <Field label="Categoría">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={fieldClass}
          >
            <option value="">Sin categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Color">
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className={fieldClass}
            >
              <option value="">Sin color</option>
              {colors.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Medida">
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className={fieldClass}
            >
              <option value="">Sin medida</option>
              {sizes.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="text-xs text-ink-muted">
          Crea categorías, colores y medidas en Catálogo → Clasificación.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio normal">
            <input
              inputMode="decimal"
              value={priceNormal}
              onChange={(e) => setPriceNormal(e.target.value)}
              className={fieldClass}
              placeholder="120"
            />
          </Field>
          <Field label="Precio de ahorro">
            <input
              required
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={fieldClass}
              placeholder="85"
            />
          </Field>
        </div>
        <p className="text-xs text-ink-muted">
          Se cobra el precio de ahorro. El normal se muestra tachado si es mayor.
        </p>
        <Field label="Stock">
          <input
            required
            inputMode="numeric"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className={fieldClass}
          />
        </Field>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
            Identificador
          </p>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setCodeMode("barcode");
                if (isCreate) setCodeManual(false);
              }}
              className={`rounded-2xl py-3 text-sm font-semibold ${
                codeMode === "barcode"
                  ? "bg-accent text-white"
                  : "bg-bg-elevated text-ink-muted"
              }`}
            >
              Código de barras
            </button>
            <button
              type="button"
              onClick={() => {
                setCodeMode("sku");
                if (isCreate) setCodeManual(false);
              }}
              className={`rounded-2xl py-3 text-sm font-semibold ${
                codeMode === "sku"
                  ? "bg-accent text-white"
                  : "bg-bg-elevated text-ink-muted"
              }`}
            >
              Numeración
            </button>
          </div>

          <p className="mb-2 text-xs text-ink-muted">
            {generating
              ? "Generando siguiente número…"
              : codeManual
                ? "Número manual (puedes regenerar)"
                : "Se asigna automáticamente al registrar"}
          </p>

          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeManual(true);
              }}
              className={`${fieldClass} flex-1 font-mono tracking-wide`}
              placeholder="Se genera solo…"
            />
            <button
              type="button"
              onClick={() => void fillNextCode(codeMode)}
              disabled={generating}
              className="rounded-2xl bg-bg-elevated px-3 text-sm font-bold text-ink disabled:opacity-50"
            >
              Auto
            </button>
            {codeMode === "barcode" ? (
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="rounded-2xl bg-ink px-4 font-semibold text-white"
              >
                Cam
              </button>
            ) : null}
          </div>
        </div>

        <label className="flex items-center gap-3 rounded-2xl bg-bg-elevated px-4 py-3">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-5 w-5 accent-[var(--accent)]"
          />
          <span className="text-sm font-semibold">Producto activo</span>
        </label>

        {error ? <p className="text-sm text-accent">{error}</p> : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-2xl bg-accent py-4 text-base font-bold text-white disabled:opacity-60"
        >
          {busy ? "Guardando…" : "Guardar producto"}
        </button>
      </form>

      {scannerOpen ? (
        <BarcodeScanner
          onClose={() => setScannerOpen(false)}
          onScan={(value) => {
            setCode(value);
            setCodeManual(true);
            setScannerOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-muted">
        {label}
      </span>
      {children}
    </label>
  );
}
