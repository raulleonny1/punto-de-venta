"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ProductEditor } from "@/components/ProductEditor";
import { getProduct } from "@/lib/products";
import type { Product } from "@/lib/types";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const item = await getProduct(params.id);
        if (!item) {
          setError("Producto no encontrado");
          return;
        }
        setProduct(item);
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
