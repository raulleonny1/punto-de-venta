import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "./firebase";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

export async function uploadProductImage(
  file: File,
  productKey: string,
): Promise<string> {
  if (!ALLOWED.has(file.type) && !file.type.startsWith("image/")) {
    throw new Error("Solo se permiten imágenes (JPG, PNG, WEBP…).");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("La imagen supera 5 MB. Elige una más liviana.");
  }

  const ext =
    file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
    "jpg";
  const path = `products/${productKey}/${Date.now()}.${ext}`;
  const storageRef = ref(getFirebaseStorage(), path);
  await uploadBytes(storageRef, file, {
    contentType: file.type || "image/jpeg",
    cacheControl: "public,max-age=31536000",
  });
  return getDownloadURL(storageRef);
}
