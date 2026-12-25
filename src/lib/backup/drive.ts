/**
 * Google Drive direto do navegador, sem servidor. Escopo drive.file: o app só enxerga
 * os arquivos que ele mesmo criou. O token fica apenas em memória.
 */
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
// Os backups antigos (pasta "Photo Earth") continuam na lista: a busca é por appProperties, não pela pasta.
const FOLDER = 'Trip Album';

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
}
interface TokenClient {
  requestAccessToken(options?: { prompt?: string }): void;
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback: (error: { type: string }) => void;
      }): TokenClient;
      hasGrantedAllScopes(response: TokenResponse, scope: string): boolean;
    };
  };
}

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

export const driveConfigured = CLIENT_ID !== '';

let script: Promise<Gis> | undefined;
let token: { value: string; expiresAt: number } | undefined;

/** Carregar antes do clique: o navegador bloqueia a janela de login se ela demorar a abrir. */
export function preloadGoogle(): Promise<Gis> {
  script ??= new Promise<Gis>((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://accounts.google.com/gsi/client';
    tag.async = true;
    tag.onload = () => resolve((window as unknown as { google: Gis }).google);
    tag.onerror = () => {
      script = undefined;
      tag.remove();
      reject(new DriveError('offline'));
    };
    document.head.append(tag);
  });
  return script;
}

async function authorize(): Promise<string> {
  if (token && token.expiresAt > Date.now()) return token.value;
  const google = await preloadGoogle();
  return new Promise((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback(response) {
          if (!response.access_token || !google.accounts.oauth2.hasGrantedAllScopes(response, SCOPE)) {
            reject(new DriveError('denied'));
            return;
          }
          token = { value: response.access_token, expiresAt: Date.now() + (Number(response.expires_in) - 60) * 1000 };
          resolve(token.value);
        },
        error_callback: (error) => reject(new DriveError(error.type === 'popup_closed' ? 'cancelled' : 'failed')),
      })
      .requestAccessToken({ prompt: '' });
  });
}

function errorFor(status: number, body: string) {
  if (status === 401) token = undefined;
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
