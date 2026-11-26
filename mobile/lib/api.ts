import * as SecureStore from 'expo-secure-store';

export const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api';
export const TOKEN_KEY = 'armonia_token';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function deleteToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export function avatarEndpoint(userId: string): string {
  const root = API_BASE.replace(/\/api\/?$/, '');
  return `${root}/api/users/${encodeURIComponent(userId)}/avatar`;
}

export function pdfEndpoint(songId: string, versionId?: string | null, offset = 0): string {
  const root = API_BASE.replace(/\/api\/?$/, '');
  const params = new URLSearchParams({ offset: String(Math.trunc(offset)) });
  if (versionId) params.set('versionId', versionId);
  return `${root}/api/songs/${encodeURIComponent(songId)}/pdf?${params.toString()}`;
}

export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function prepareBody(body: unknown): BodyInit | undefined {
  if (body === undefined || body === null) return undefined;
  if (isFormData(body) || typeof body === 'string' || body instanceof Blob || body instanceof URLSearchParams) {
    return body;
  }
  return JSON.stringify(body);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = await getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const body = init.body;
  if (!isFormData(body) && body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  let response: Response;
  try {
    response = await fetch(url, { ...init, body, headers, credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor', 0);
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const error =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `Error ${response.status}`;
    throw new ApiError(error, response.status);
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) return (await response.json()) as T;
  if (contentType.includes('text/')) return (await response.text()) as unknown as T;
  return (await response.blob()) as unknown as T;
}

export function get<T>(path: string, init?: RequestInit): Promise<T> {
  return api<T>(path, { ...init, method: 'GET' });
}

export function post<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  return api<T>(path, { ...init, method: 'POST', body: prepareBody(body) });
}

export function patch<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  return api<T>(path, { ...init, method: 'PATCH', body: prepareBody(body) });
}

export function remove<T>(path: string, init?: RequestInit): Promise<T> {
  return api<T>(path, { ...init, method: 'DELETE' });
}
