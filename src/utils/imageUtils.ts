export interface ProcessedImage {
  previewUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
  sizeLabel: string;
}

const MAX_DIMENSION = 800;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export async function processImageFile(file: File): Promise<ProcessedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih bukan gambar. Gunakan format JPG, PNG, atau WebP.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  return processImageDataUrl(dataUrl, file.type);
}

export async function processImageDataUrl(
  dataUrl: string,
  originalMime = 'image/jpeg'
): Promise<ProcessedImage> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gambar tidak dapat dimuat atau formatnya rusak.'));
    el.src = dataUrl;
  });

  let { width, height } = img;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      height = Math.round((height * MAX_DIMENSION) / width);
      width = MAX_DIMENSION;
    } else {
      width = Math.round((width * MAX_DIMENSION) / height);
      height = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung pemrosesan kanvas gambar.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const outputMime = 'image/jpeg';
  const compressedDataUrl = canvas.toDataURL(outputMime, 0.75);
  const base64 = compressedDataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  const approxBytes = Math.round((base64.length * 3) / 4);

  return {
    previewUrl: compressedDataUrl,
    base64,
    mimeType: outputMime,
    width,
    height,
    sizeLabel: formatBytes(approxBytes),
  };
}
