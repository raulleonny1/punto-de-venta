import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  type DocumentData,
} from "firebase/firestore";
import { getDb } from "./firebase";
import type { AttributeKind, CatalogAttribute, Category } from "./types";

function mapCategory(id: string, data: DocumentData): Category {
  return {
    id,
    name: data.name,
    active: data.active !== false,
    createdAt: data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt ?? Date.now(),
  };
}

function mapAttribute(id: string, data: DocumentData): CatalogAttribute {
  return {
    id,
    kind: data.kind as AttributeKind,
    name: data.name,
    active: data.active !== false,
    createdAt: data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt ?? Date.now(),
  };
}

export async function listCategories(activeOnly = false): Promise<Category[]> {
  const snap = await getDocs(collection(getDb(), "categories"));
  const items = snap.docs
    .map((d) => mapCategory(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  return activeOnly ? items.filter((c) => c.active) : items;
}

export async function createCategory(name: string): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(collection(getDb(), "categories"), {
    name: name.trim(),
    active: true,
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateCategory(
  id: string,
  input: Partial<Pick<Category, "name" | "active">>,
): Promise<void> {
  const nextName = input.name?.trim();
  await updateDoc(doc(getDb(), "categories", id), {
    ...input,
    ...(nextName !== undefined ? { name: nextName } : {}),
    updatedAt: Date.now(),
  });

  // Mantener el nombre visible en productos que ya usan esta categoría
  if (nextName) {
    const snap = await getDocs(
      query(collection(getDb(), "products"), where("categoryId", "==", id)),
    );
    await Promise.all(
      snap.docs.map((d) =>
        updateDoc(d.ref, { categoryName: nextName, updatedAt: Date.now() }),
      ),
    );
  }
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(getDb(), "categories", id));
}

export async function listAttributes(
  kind?: AttributeKind,
  activeOnly = false,
): Promise<CatalogAttribute[]> {
  const snap = await getDocs(collection(getDb(), "attributes"));
  let items = snap.docs.map((d) => mapAttribute(d.id, d.data()));
  if (kind) items = items.filter((a) => a.kind === kind);
  items.sort((a, b) => a.name.localeCompare(b.name, "es"));
  return activeOnly ? items.filter((a) => a.active) : items;
}

export async function createAttribute(
  kind: AttributeKind,
  name: string,
): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(collection(getDb(), "attributes"), {
    kind,
    name: name.trim(),
    active: true,
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateAttribute(
  id: string,
  input: Partial<Pick<CatalogAttribute, "name" | "active">>,
): Promise<void> {
  await updateDoc(doc(getDb(), "attributes", id), {
    ...input,
    updatedAt: Date.now(),
  });
}

export async function deleteAttribute(id: string): Promise<void> {
  await deleteDoc(doc(getDb(), "attributes", id));
}
