export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function prepareBody(body: unknown): BodyInit | undefined {
  if (body === undefined || body === null) return undefined;
  if (isFormData(body) || typeof body === 'string' || body instanceof Blob || body instanceof URLSearchParams) {
    return body as BodyInit;
  }
  return JSON.stringify(body);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const body = init.body;
  if (!isFormData(body) && body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  let response: Response;
  try {
    response = await fetch(url, { ...init, body, headers, credentials: 'include', cache: 'no-store' });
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

export async function downloadBlob(path: string, filename: string): Promise<void> {
  const blob = await api<Blob>(path);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
