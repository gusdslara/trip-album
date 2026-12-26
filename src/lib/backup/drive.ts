/**
 * Google Drive direto do navegador, sem servidor. Escopo drive.file: o app só enxerga
 * os arquivos que ele mesmo criou. O token fica apenas em memória.
 */
import { GoogleAuthError, clearGoogleToken, isGoogleConfigured, preloadGoogle, requestGoogleToken } from '../google/auth';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
// Os backups antigos (pasta "Photo Earth") continuam na lista: a busca é por appProperties, não pela pasta.
const FOLDER = 'Trip Album';

export { preloadGoogle };

export interface DriveBackup {
  id: string;
  name: string;
  createdTime: string;
  size: string;
}
export type DriveErrorCode = 'cancelled' | 'denied' | 'offline' | 'full' | 'failed';
export class DriveError extends Error {
  constructor(readonly code: DriveErrorCode) {
    super(code);
  }
}

export const driveConfigured = isGoogleConfigured();

async function authorize(): Promise<string> {
  try {
    return await requestGoogleToken(SCOPE);
  } catch (error) {
    if (error instanceof GoogleAuthError) throw new DriveError(error.code);
    throw new DriveError('failed');
  }
}

function errorFor(status: number, body: string) {
  if (status === 401) clearGoogleToken(SCOPE);
  if (body.includes('storageQuotaExceeded')) return new DriveError('full');
  return new DriveError(status === 401 || status === 403 ? 'denied' : 'failed');
}

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${await authorize()}`);
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new DriveError('offline');
  }
  if (!response.ok) throw errorFor(response.status, await response.text());
  return response;
}

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function folderId(): Promise<string> {
  const q = `name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const found = (await (await request(`${API}?${new URLSearchParams({ q, fields: 'files(id)' })}`)).json()) as { files: { id: string }[] };
  if (found.files[0]) return found.files[0].id;
  const created = await request(`${API}?fields=id`, json({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }));
  return ((await created.json()) as { id: string }).id;
}

/** Pede o login já no clique, antes de montar o arquivo. */
export const connect = async () => void (await authorize());

/** Cada backup é um arquivo novo: um backup ruim nunca substitui um bom. */
export async function uploadBackup(file: File, onProgress: (fraction: number) => void) {
  const parent = await folderId();
  const session = await request(
    `${UPLOAD}?uploadType=resumable&fields=id`,
    json({ name: file.name, mimeType: 'application/zip', parents: [parent], appProperties: { photoEarth: 'backup' } }),
  );
  const location = session.headers.get('Location');
  if (!location) throw new DriveError('failed');
  // fetch ainda não informa progresso de envio; XHR informa.
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', location);
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(errorFor(xhr.status, xhr.responseText)));
    xhr.onerror = () => reject(new DriveError('offline'));
    xhr.send(file);
  });
}

export async function listBackups(): Promise<DriveBackup[]> {
  const params = new URLSearchParams({
    q: "appProperties has { key='photoEarth' and value='backup' } and trashed=false",
    orderBy: 'createdTime desc',
    pageSize: '20',
    fields: 'files(id,name,createdTime,size)',
  });
  return ((await (await request(`${API}?${params}`)).json()) as { files: DriveBackup[] }).files;
}

export async function downloadBackup(id: string): Promise<Blob> {
  return (await request(`${API}/${encodeURIComponent(id)}?alt=media`)).blob();
}
