"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { ProductEditor } from "@/components/ProductEditor";
import { getDb } from "@/lib/firebase";
import type { Product } from "@/lib/types";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const snap = await getDoc(doc(getDb(), "products", params.id));
        if (!snap.exists()) {
          setError("Producto no encontrado");
          return;
        }
        const data = snap.data();
        setProduct({
          id: snap.id,
          name: data.name,
          price: data.price,
          priceNormal:
            typeof data.priceNormal === "number" ? data.priceNormal : undefined,
          stock: data.stock,
          barcode: data.barcode,
          sku: data.sku,
          imageUrl: data.imageUrl,
          description: data.description || undefined,
          categoryId: data.categoryId || undefined,
          categoryName: data.categoryName || undefined,
          color: data.color || undefined,
          size: data.size || undefined,
          active: data.active !== false,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        });
      } catch {
        setError("No se pudo cargar el producto");
      }
    }
    void load();
  }, [params.id]);

  if (error) {
    return <p className="px-5 pt-10 text-accent">{error}</p>;
  }
  if (!product) {
    return <p className="px-5 pt-10 text-ink-muted">Cargando…</p>;
  }

  return <ProductEditor mode="edit" product={product} />;
}
