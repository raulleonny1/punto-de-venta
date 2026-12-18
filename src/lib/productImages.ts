/** Comprime una foto a JPEG liviano para guardarla en Firestore (sin Storage). */
const MAX_EDGE = 900;
const MAX_BYTES = 700_000; // margen bajo el límite de 1 MB del documento
const QUALITIES = [0.72, 0.58, 0.45, 0.35];

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen."));
    };
    img.src = url;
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

/**
 * Redimensiona y comprime la foto a un data URL JPEG.
 * Sirve para `<img src>` y se guarda en el campo imageUrl de Firestore.
 */
export async function compressProductImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/") && file.type !== "") {
    throw new Error("Solo se permiten imágenes (JPG, PNG, WEBP…).");
  }

  const img = await loadImage(file);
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
