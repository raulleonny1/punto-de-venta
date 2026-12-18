/** Miniatura JPEG liviana para Firestore (sin Storage). */
const MAX_EDGE = 320;
const MAX_BYTES = 45_000;
const QUALITIES = [0.62, 0.5, 0.4, 0.32, 0.24];

function loadImage(src: string | File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let objectUrl: string | null = null;
    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo leer la imagen."));
    };
    if (typeof src === "string") {
      img.src = src;
    } else {
      objectUrl = URL.createObjectURL(src);
      img.src = objectUrl;
    }
  });
}

function canvasToJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("No se pudo comprimir la imagen."));
        else resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo convertir la imagen."));
    reader.readAsDataURL(blob);
  });
}

async function compressFromImage(img: HTMLImageElement): Promise<string> {
  const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este dispositivo no puede procesar la foto.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let blob: Blob | null = null;
  for (const q of QUALITIES) {
    blob = await canvasToJpeg(canvas, q);
    if (blob.size <= MAX_BYTES) break;
  }

  if (!blob || blob.size > MAX_BYTES) {
    throw new Error(
      "La foto sigue siendo muy pesada. Prueba otra más simple o recorta.",
    );
  }

  return blobToDataUrl(blob);
}

/** Comprime un archivo a miniatura para listas rápidas. */
export async function compressProductImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/") && file.type !== "") {
    throw new Error("Solo se permiten imágenes (JPG, PNG, WEBP…).");
  }
  return compressFromImage(await loadImage(file));
}

/** Recomprime un data URL / URL existente a miniatura. */
export async function recompressDataUrl(dataUrl: string): Promise<string> {
  return compressFromImage(await loadImage(dataUrl));
}

/** Imagen a mostrar en listas (miniatura preferida). */
export function productImageSrc(product: {
  imageThumb?: string;
  imageUrl?: string;
}): string | undefined {
  if (product.imageThumb) return product.imageThumb;
  // Evita pintar fotos enormes viejas en listas (trababan el teléfono)
  if (product.imageUrl && product.imageUrl.length < 80_000) {
    return product.imageUrl;
  }
  return undefined;
}
