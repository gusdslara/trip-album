/**
 * Google Photos Picker API (2025/2026) — zero storage no servidor.
 * Escopo: https://www.googleapis.com/auth/photospicker.mediaitems.readonly
 *
 * Observação oficial do Google: a Picker API não expõe GPS/localização por privacidade.
 * Após selecionar e baixar as imagens, o app tenta ler EXIF (caso exista) e permite
 * posicionar facilmente no globo se não houver coordenadas.
 */
import { GoogleAuthError, clearGoogleToken, requestGoogleToken } from '../google/auth';
import { readMeta } from './process';
import type { LocatedPhotoFile, TakeoutResult } from './takeout';

export const PHOTOS_SCOPE = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly';
const PICKER_API = 'https://photospicker.googleapis.com/v1';
const PROXY_URL = import.meta.env.VITE_PHOTOS_PROXY_URL?.trim() ?? '';

export type GooglePhotosErrorCode = 'cancelled' | 'denied' | 'offline' | 'cors' | 'failed';

export class GooglePhotosError extends Error {
  constructor(readonly code: GooglePhotosErrorCode) {
    super(code);
  }
}

export type PickerStep = 'auth' | 'session' | 'waiting' | 'listing' | 'downloading';

export interface PickGooglePhotosOptions {
  signal?: AbortSignal;
  onStep?: (step: PickerStep, detail?: { pickerUri?: string; done?: number; total?: number }) => void;
}

interface PickerSession {
  id: string;
  pickerUri: string;
  mediaItemsSet?: boolean;
  pollingConfig?: {
    pollInterval?: string;
    timeoutIn?: string;
  };
}

interface PickedMediaItem {
  id: string;
  createTime?: string;
  type?: string;
  mediaFile?: {
    baseUrl: string;
    mimeType?: string;
    filename?: string;
  };
}

function parseDurationMs(value: string | undefined, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const match = /^([\d.]+)s$/i.exec(value.trim());
  if (!match) return fallbackMs;
  return Math.max(1500, Math.round(Number(match[1]) * 1000));
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new GooglePhotosError('cancelled'));
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new GooglePhotosError('cancelled'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function apiFetch(url: string, token: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new GooglePhotosError('cancelled');
    }
    throw new GooglePhotosError('offline');
  }
  if (response.status === 401) {
    clearGoogleToken(PHOTOS_SCOPE);
    throw new GooglePhotosError('denied');
  }
  if (response.status === 403) throw new GooglePhotosError('denied');
  if (!response.ok) throw new GooglePhotosError('failed');
  return response;
}

async function downloadPickedMedia(baseUrl: string, token: string, signal?: AbortSignal): Promise<Blob> {
  const target = `${baseUrl}=w2560-h2560`;
  try {
    if (PROXY_URL) {
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target, token }),
        signal,
      });
      if (!response.ok) throw new GooglePhotosError('failed');
      return await response.blob();
    }
    const response = await fetch(target, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    if (!response.ok) throw new GooglePhotosError('failed');
    return await response.blob();
  } catch (error) {
    if (error instanceof GooglePhotosError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new GooglePhotosError('cancelled');
    }
    // lh3.googleusercontent.com normalmente bloqueia fetch() direto por CORS sem proxy.
    throw new GooglePhotosError('cors');
  }
}

export async function pickGooglePhotos(options: PickGooglePhotosOptions = {}): Promise<TakeoutResult> {
  const { signal, onStep } = options;
  onStep?.('auth');

  let token: string;
  try {
    token = await requestGoogleToken(PHOTOS_SCOPE);
  } catch (error) {
    if (error instanceof GoogleAuthError) throw new GooglePhotosError(error.code);
    throw new GooglePhotosError('failed');
  }
  if (signal?.aborted) throw new GooglePhotosError('cancelled');

  onStep?.('session');
  const sessionRes = await apiFetch(`${PICKER_API}/sessions`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    signal,
  });
  const session = (await sessionRes.json()) as PickerSession;
  const pickerUri = `${session.pickerUri}${session.pickerUri.endsWith('/autoclose') ? '' : '/autoclose'}`;

  try {
    window.open(pickerUri, 'trip-album-google-photos', 'width=960,height=720,noopener');
    onStep?.('waiting', { pickerUri });

    const intervalMs = parseDurationMs(session.pollingConfig?.pollInterval, 2500);
    const maxAttempts = 120;
    let ready = Boolean(session.mediaItemsSet);

    for (let attempt = 0; attempt < maxAttempts && !ready; attempt++) {
      await waitAbortable(intervalMs, signal);
      const pollRes = await apiFetch(`${PICKER_API}/sessions/${encodeURIComponent(session.id)}`, token, { signal });
      const polled = (await pollRes.json()) as PickerSession;
      ready = Boolean(polled.mediaItemsSet);
    }

    if (!ready) throw new GooglePhotosError('cancelled');

    onStep?.('listing');
    const items: PickedMediaItem[] = [];
    let pageToken = '';
    do {
      const params = new URLSearchParams({ sessionId: session.id, pageSize: '100' });
      if (pageToken) params.set('pageToken', pageToken);
      const listRes = await apiFetch(`${PICKER_API}/mediaItems?${params}`, token, { signal });
      const data = (await listRes.json()) as { mediaItems?: PickedMediaItem[]; nextPageToken?: string };
      for (const item of data.mediaItems ?? []) {
        const mime = item.mediaFile?.mimeType ?? '';
        if (item.mediaFile?.baseUrl && (item.type === 'PHOTO' || mime.startsWith('image/'))) {
          items.push(item);
        }
      }
      pageToken = data.nextPageToken ?? '';
    } while (pageToken);

    const located: LocatedPhotoFile[] = [];
    const unlocated: File[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      onStep?.('downloading', { done: i + 1, total: items.length });
      const blob = await downloadPickedMedia(item.mediaFile!.baseUrl, token, signal);
      const filename = item.mediaFile!.filename || `google-photo-${i + 1}.jpg`;
      const mimeType = item.mediaFile!.mimeType || blob.type || 'image/jpeg';
      const file = new File([blob], filename, { type: mimeType });
      const meta = await readMeta(file);
      const fallbackTs = item.createTime ? Date.parse(item.createTime) : NaN;
      const takenAt = meta.takenAt ?? (Number.isFinite(fallbackTs) ? fallbackTs : null);

      if (meta.gps) located.push({ file, lat: meta.gps.lat, lon: meta.gps.lon, takenAt });
      else unlocated.push(file);
    }

    return { located, unlocated };
  } finally {
    void fetch(`${PICKER_API}/sessions/${encodeURIComponent(session.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
}
