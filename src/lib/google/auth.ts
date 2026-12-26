/**
 * Autenticação Google Identity Services (OAuth 2.0) compartilhada entre Google Drive e Google Fotos.
 * Tudo fica em memória; nenhum segredo é embutido no app.
 */

export type GoogleAuthErrorCode = 'cancelled' | 'denied' | 'offline' | 'failed';

export class GoogleAuthError extends Error {
  constructor(readonly code: GoogleAuthErrorCode) {
    super(code);
  }
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
}
interface TokenClient {
  requestAccessToken(options?: { prompt?: string }): void;
}
export interface Gis {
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

const ENV_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '';
const CUSTOM_ID_KEY = 'trip-album:google-client-id';

let script: Promise<Gis> | undefined;
const tokens = new Map<string, { value: string; expiresAt: number }>();

function readCustomId(): string {
  try {
    return typeof localStorage === 'undefined' ? '' : (localStorage.getItem(CUSTOM_ID_KEY)?.trim() ?? '');
  } catch {
    return '';
  }
}

export function getEnvGoogleClientId(): string {
  return ENV_CLIENT_ID;
}

export function getGoogleClientId(): string {
  return ENV_CLIENT_ID || readCustomId();
}

export function hasCustomGoogleClientId(): boolean {
  return !ENV_CLIENT_ID && readCustomId() !== '';
}

export function setCustomGoogleClientId(clientId: string): void {
  const clean = clientId.trim();
  tokens.clear();
  try {
    if (typeof localStorage === 'undefined') return;
    if (clean) localStorage.setItem(CUSTOM_ID_KEY, clean);
    else localStorage.removeItem(CUSTOM_ID_KEY);
  } catch {
    // Storage indisponível.
  }
}

export function isGoogleConfigured(): boolean {
  return getGoogleClientId() !== '';
}

/** Carregar antes do clique: o navegador bloqueia a janela de login se ela demorar a abrir. */
export function preloadGoogle(): Promise<Gis> {
  script ??= new Promise<Gis>((resolve, reject) => {
    const existing = (window as unknown as { google?: Gis }).google;
    if (existing?.accounts?.oauth2) return resolve(existing);
    const tag = document.createElement('script');
    tag.src = 'https://accounts.google.com/gsi/client';
    tag.async = true;
    tag.onload = () => resolve((window as unknown as { google: Gis }).google);
    tag.onerror = () => {
      script = undefined;
      tag.remove();
      reject(new GoogleAuthError('offline'));
    };
    document.head.append(tag);
  });
  return script;
}

export async function requestGoogleToken(scope: string, prompt = ''): Promise<string> {
  const clientId = getGoogleClientId();
  if (!clientId) throw new GoogleAuthError('failed');
  const cached = tokens.get(scope);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const google = await preloadGoogle();
  return new Promise((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope,
        callback(response) {
          if (!response.access_token || !google.accounts.oauth2.hasGrantedAllScopes(response, scope)) {
            reject(new GoogleAuthError('denied'));
            return;
          }
          tokens.set(scope, {
            value: response.access_token,
            expiresAt: Date.now() + (Number(response.expires_in) - 60) * 1000,
          });
          resolve(response.access_token);
        },
        error_callback: (error) => reject(new GoogleAuthError(error.type === 'popup_closed' ? 'cancelled' : 'failed')),
      })
      .requestAccessToken({ prompt });
  });
}

export function clearGoogleToken(scope?: string): void {
  if (scope) tokens.delete(scope);
  else tokens.clear();
}
