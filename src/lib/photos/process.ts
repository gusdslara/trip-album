import type { Photo } from '../domain/album';

const MAX_SIDE = 2560;
const THUMB_SIDE = 480;
const KEEP_ORIGINAL_BYTES = 4 * 1024 * 1024;

export interface PhotoMeta {
  takenAt: number | null;
  gps: { lat: number; lon: number } | null;
}

export async function readMeta(file: Blob): Promise<PhotoMeta> {
  try {
    const { default: exifr } = await import('exifr');
    const data = await exifr.parse(file, { pick: ['DateTimeOriginal', 'CreateDate', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef'] });
    const taken: unknown = data?.DateTimeOriginal ?? data?.CreateDate;
    const lat: unknown = data?.latitude;
    const lon: unknown = data?.longitude;
    const hasGps = typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
    return {
      takenAt: taken instanceof Date && !Number.isNaN(taken.getTime()) ? taken.getTime() : null,
      gps: hasGps ? { lat, lon } : null,
    };
  } catch {
    // Sem EXIF ou formato sem metadados: a foto continua válida.
    return { takenAt: null, gps: null };
  }
}

async function isHeic(file: Blob) {
  const header = new TextDecoder('latin1').decode(await file.slice(4, 12).arrayBuffer());
  return /^ftyp(hei|hev|mif1|msf1)/.test(header);
}

async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (error) {
    if (!(await isHeic(file))) throw error;
    // Só o Safari lê HEIC (fotos de iPhone). Nos demais, decodifica com libheif em WebAssembly.
    const { heicTo } = await import('./heic');
    return createImageBitmap(await heicTo({ blob: file, type: 'image/jpeg', quality: 0.95 }));
  }
}

async function toJpeg(bitmap: ImageBitmap, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('canvas encode failed');
  return { blob, width: canvas.width, height: canvas.height };
}

/** Converte qualquer imagem aceita em JPEG de até 2560 px, que abre em todo aparelho. */
export async function processPhoto(file: File, tripId: string, meta?: PhotoMeta): Promise<Photo> {
  const { takenAt } = meta ?? (await readMeta(file));
  const bitmap = await decode(file);
  try {
    const keep = file.type === 'image/jpeg' && file.size <= KEEP_ORIGINAL_BYTES && Math.max(bitmap.width, bitmap.height) <= MAX_SIDE;
    const image = keep ? { blob: file as Blob, width: bitmap.width, height: bitmap.height } : await toJpeg(bitmap, MAX_SIDE, 0.9);
    const thumb = await toJpeg(bitmap, THUMB_SIDE, 0.82);
    return {
      id: crypto.randomUUID(),
      tripId,
      name: file.name,
      width: image.width,
      height: image.height,
      takenAt,
      // Cópia própria: o arquivo original pode ser movido ou apagado depois.
      image: keep ? new Blob([await file.arrayBuffer()], { type: 'image/jpeg' }) : image.blob,
      thumb: thumb.blob,
    };
  } finally {
    bitmap.close();
  }
}
