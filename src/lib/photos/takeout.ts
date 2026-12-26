import { BlobReader, TextWriter, Uint8ArrayWriter, ZipReader, type FileEntry } from '@zip.js/zip.js';
import { findTakeoutJsonKey, parseTakeoutJson } from './cluster';
import { readMeta } from './process';

export interface LocatedPhotoFile {
  file: File;
  lat: number;
  lon: number;
  takenAt: number | null;
}

export interface TakeoutResult {
  located: LocatedPhotoFile[];
  unlocated: File[];
}

const IMAGE_RE = /\.(jpe?g|png|webp|hei[cf])$/i;
const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

function mimeFor(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXT[ext] ?? 'image/jpeg';
}

/** Detecta se um ZIP é um backup do Trip Album (contém album.json na raiz). */
export async function isTripAlbumArchive(file: Blob): Promise<boolean> {
  const reader = new ZipReader(new BlobReader(file));
  try {
    const entries = await reader.getEntries();
    return entries.some((entry) => !entry.directory && entry.filename === 'album.json');
  } catch {
    return false;
  } finally {
    await reader.close();
  }
}

/**
 * Lê um ZIP exportado do Google Takeout (Google Fotos) 100% no navegador.
 * Cruza cada foto com seu sidecar JSON (`geoDataExif` / `geoData`) e faz fallback para EXIF local.
 */
export async function readTakeoutZip(
  file: Blob,
  onProgress?: (info: { phase: 'scan' | 'extract'; done: number; total: number }) => void,
): Promise<TakeoutResult> {
  const reader = new ZipReader(new BlobReader(file));
  try {
    const entries = await reader.getEntries();
    const fileEntries = entries.filter((entry): entry is FileEntry => !entry.directory && !/\/trash\//i.test(`/${entry.filename}`));

    const jsonEntries = new Map<string, FileEntry>();
    const imageEntries: FileEntry[] = [];
    for (const entry of fileEntries) {
      if (entry.filename.toLowerCase().endsWith('.json')) jsonEntries.set(entry.filename, entry);
      else if (IMAGE_RE.test(entry.filename)) imageEntries.push(entry);
    }

    const jsonKeys = new Set(jsonEntries.keys());
    onProgress?.({ phase: 'scan', done: 0, total: imageEntries.length });

    const located: LocatedPhotoFile[] = [];
    const unlocated: File[] = [];

    for (let i = 0; i < imageEntries.length; i++) {
      const entry = imageEntries[i]!;
      const jsonKey = findTakeoutJsonKey(entry.filename, jsonKeys);
      let jsonMeta: { gps: { lat: number; lon: number } | null; takenAt: number | null } = { gps: null, takenAt: null };
      if (jsonKey) {
        try {
          const text = await jsonEntries.get(jsonKey)!.getData(new TextWriter());
          jsonMeta = parseTakeoutJson(text);
        } catch {
          // Segue sem sidecar se este JSON específico falhar.
        }
      }

      const bytes = await entry.getData(new Uint8ArrayWriter());
      const name = entry.filename.split('/').pop() ?? entry.filename;
      const photoFile = new File([bytes], name, { type: mimeFor(name) });

      let gps = jsonMeta.gps;
      let takenAt = jsonMeta.takenAt;
      if (!gps || !takenAt) {
        const exif = await readMeta(photoFile);
        gps ??= exif.gps;
        takenAt ??= exif.takenAt;
      }

      if (gps) located.push({ file: photoFile, lat: gps.lat, lon: gps.lon, takenAt });
      else unlocated.push(photoFile);

      onProgress?.({ phase: 'extract', done: i + 1, total: imageEntries.length });
    }

    return { located, unlocated };
  } finally {
    await reader.close();
  }
}
