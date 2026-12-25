import { BlobReader, BlobWriter, TextReader, TextWriter, ZipReader, ZipWriter, configure, type FileEntry } from '@zip.js/zip.js';
import { isValidDate, type Photo, type Trip } from '../domain/album';

/**
 * Formato: um ZIP comum, legível sem o app.
 *   index.html    álbum para abrir em qualquer navegador
 *   album.json    dados para importar de volta
 *   fotos/        imagens separadas por viagem
 *   miniaturas/   prévias
 */
// Nome antigo do app, mantido de propósito: é o que faz os backups já baixados continuarem abrindo.
export const FORMAT = 'photo-earth';
export const VERSION = 1;

configure({ useWebWorkers: false });

const IMAGE_TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export type ArchiveErrorCode = 'not-archive' | 'newer-version' | 'corrupt';
export class ArchiveError extends Error {
  constructor(readonly code: ArchiveErrorCode) {
    super(code);
  }
}

interface ManifestPhoto {
  id: string;
  name: string;
  width: number;
  height: number;
  takenAt: number | null;
  image: string;
  thumb: string;
}
type ManifestTrip = Omit<Trip, 'photoIds'> & { photos: ManifestPhoto[] };

const slug = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w -]/g, '').trim().slice(0, 48).trim() || 'viagem';

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function viewerHtml(trips: ManifestTrip[]) {
  const sections = trips.map((trip) => `<section><h2>${escapeHtml(trip.name || '–')}</h2><p>${escapeHtml(trip.date)}</p>${trip.notes ? `<p class="n">${escapeHtml(trip.notes)}</p>` : ''}<div>${trip.photos
    .map((photo) => `<a href="${encodeURI(photo.image)}"><img loading="lazy" src="${encodeURI(photo.thumb)}" alt="${escapeHtml(photo.name)}"></a>`)
    .join('')}</div></section>`);
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Trip Album</title>
<style>body{margin:0 auto;max-width:1100px;padding:24px;background:#070b11;color:#eef1f5;font:16px/1.5 system-ui}h2{margin:40px 0 0}p{margin:0 0 12px;color:#a9b3c0}.n{white-space:pre-wrap;color:inherit}div{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}img{width:100%;aspect-ratio:1;object-fit:cover;display:block}</style>
<h1>Trip Album</h1>${sections.join('')}</html>`;
}

export function archiveName(now = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `trip-album-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.zip`;
}

export async function createArchive(
  trips: readonly Trip[],
  getPhoto: (id: string) => Promise<Photo | undefined>,
  onProgress: (fraction: number) => void = () => {},
): Promise<Blob> {
  // JPEG já é comprimido: nível 0 só empacota, muito mais rápido no celular.
  const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0 });
  const manifest: ManifestTrip[] = [];
  const total = trips.reduce((sum, trip) => sum + trip.photoIds.length, 0);
  let done = 0;

  for (const [tripIndex, trip] of trips.entries()) {
    const { photoIds, ...rest } = trip;
    const folder = `fotos/${String(tripIndex + 1).padStart(3, '0')} ${slug(trip.name)}`;
    const photos: ManifestPhoto[] = [];
    for (const id of photoIds) {
      const photo = await getPhoto(id);
      onProgress(++done / total);
      if (!photo) continue;
      const extension = Object.entries(IMAGE_TYPES).find(([, type]) => type === photo.image.type)?.[0] ?? 'jpg';
      const image = `${folder}/${String(photos.length + 1).padStart(4, '0')}.${extension}`;
      const thumb = `miniaturas/${id}.jpg`;
      await zip.add(image, new BlobReader(photo.image));
      await zip.add(thumb, new BlobReader(photo.thumb));
      photos.push({ id, name: photo.name, width: photo.width, height: photo.height, takenAt: photo.takenAt, image, thumb });
    }
    manifest.push({ ...rest, photos });
  }
  await zip.add('index.html', new TextReader(viewerHtml(manifest)));
  await zip.add('album.json', new TextReader(JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), trips: manifest }, null, 2)));
  return zip.close();
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,64}$/.test(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** O arquivo pode vir de qualquer lugar: nada entra no banco sem validação. */
function parseTrip(value: unknown): ManifestTrip {
  if (!isRecord(value) || !isId(value.id) || !Array.isArray(value.photos)) throw new ArchiveError('corrupt');
  const { id, name, lat, lon, date, notes, createdAt, updatedAt } = value;
  if (typeof name !== 'string' || typeof notes !== 'string' || typeof date !== 'string' || !isValidDate(date)) throw new ArchiveError('corrupt');
  if (!isNumber(lat) || Math.abs(lat) > 90 || !isNumber(lon) || Math.abs(lon) > 180) throw new ArchiveError('corrupt');
  if (!isNumber(createdAt) || !isNumber(updatedAt)) throw new ArchiveError('corrupt');
  const photos = value.photos.map((photo: unknown): ManifestPhoto => {
    if (!isRecord(photo) || !isId(photo.id) || typeof photo.image !== 'string' || typeof photo.thumb !== 'string') throw new ArchiveError('corrupt');
    if (!isNumber(photo.width) || !isNumber(photo.height)) throw new ArchiveError('corrupt');
    return {
      id: photo.id,
      name: typeof photo.name === 'string' ? photo.name : '',
      width: photo.width,
      height: photo.height,
      takenAt: isNumber(photo.takenAt) ? photo.takenAt : null,
      image: photo.image,
      thumb: photo.thumb,
    };
  });
  return { id, name, lat, lon, date, notes, createdAt, updatedAt, photos };
}

export async function readArchive(file: Blob, onProgress: (fraction: number) => void = () => {}): Promise<{ trips: Trip[]; photos: Photo[] }> {
  const zip = new ZipReader(new BlobReader(file), { checkSignature: true });
  try {
    const entries = new Map<string, FileEntry>();
    try {
      for (const entry of await zip.getEntries()) if (!entry.directory) entries.set(entry.filename, entry);
    } catch {
      throw new ArchiveError('not-archive');
    }
    const manifestEntry = entries.get('album.json');
    if (!manifestEntry) throw new ArchiveError('not-archive');

    let manifest: unknown;
    try {
      manifest = JSON.parse(await manifestEntry.getData(new TextWriter()));
    } catch {
      throw new ArchiveError('corrupt');
    }
    if (!isRecord(manifest) || manifest.format !== FORMAT || !isNumber(manifest.version)) throw new ArchiveError('not-archive');
    if (manifest.version > VERSION) throw new ArchiveError('newer-version');
    if (!Array.isArray(manifest.trips)) throw new ArchiveError('corrupt');

    const parsed = manifest.trips.map(parseTrip);
    const total = parsed.reduce((sum, trip) => sum + trip.photos.length, 0);
    const extract = async (path: string) => {
      const type = IMAGE_TYPES[path.split('.').pop() ?? ''];
      const entry = entries.get(path);
      if (!type || !entry) throw new ArchiveError('corrupt');
      try {
        return await entry.getData(new BlobWriter(type));
      } catch {
        throw new ArchiveError('corrupt');
      }
    };

    const trips: Trip[] = [];
    const photos: Photo[] = [];
    for (const { photos: items, ...trip } of parsed) {
      for (const { image, thumb, ...photo } of items) {
        photos.push({ ...photo, tripId: trip.id, image: await extract(image), thumb: await extract(thumb) });
        onProgress(photos.length / total);
      }
      trips.push({ ...trip, photoIds: items.map((photo) => photo.id) });
    }
    return { trips, photos };
  } finally {
    await zip.close();
  }
}
