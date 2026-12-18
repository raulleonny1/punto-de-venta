import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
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
  const q = query(collection(getDb(), "categories"), orderBy("name"));
  const snap = await getDocs(q);
  const items = snap.docs.map((d) => mapCategory(d.id, d.data()));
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
  await updateDoc(doc(getDb(), "categories", id), {
    ...input,
    updatedAt: Date.now(),
  });
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(getDb(), "categories", id));
}

export async function listAttributes(
  kind?: AttributeKind,
  activeOnly = false,
): Promise<CatalogAttribute[]> {
  let snap;
  if (kind) {
    try {
      const q = query(
        collection(getDb(), "attributes"),
        where("kind", "==", kind),
        orderBy("name"),
      );
      snap = await getDocs(q);
    } catch {
      const all = await getDocs(
        query(collection(getDb(), "attributes"), orderBy("name")),
      );
      snap = {
        docs: all.docs.filter((d) => d.data().kind === kind),
      };
    }
  } else {
    snap = await getDocs(
      query(collection(getDb(), "attributes"), orderBy("name")),
    );
  }

  const items = snap.docs.map((d) => mapAttribute(d.id, d.data()));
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
