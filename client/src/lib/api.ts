const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

let memoryAccessToken: string | null = null;
let memoryCsrfToken: string | null = null;
let memoryGeoCoords: { lat: number; lng: number; accuracyMeters?: number | null } | null = null;

export function setClientGeoCoords(
  coords: { lat: number; lng: number; accuracyMeters?: number | null } | null,
) {
  memoryGeoCoords = coords;
}

export function getClientGeoCoords() {
  return memoryGeoCoords;
}

export function setClientAuthTokens(accessToken: string | null, csrfToken?: string | null) {
  memoryAccessToken = accessToken;
  if (csrfToken !== undefined) {
    memoryCsrfToken = csrfToken;
  }
}

export function getClientAccessToken(): string | null {
  return memoryAccessToken;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2] ?? '') : null;
}

async function tryRefreshAccessToken(): Promise<boolean> {
  try {
    const csrf = memoryCsrfToken || readCookie('csrf_token');
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (json?.success && json.data?.accessToken) {
      setClientAuthTokens(json.data.accessToken, json.data.csrfToken);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRetry?: boolean } = {},
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const { skipAuthRetry, headers, body, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const csrf = memoryCsrfToken || readCookie('csrf_token');
  const requestHeaders: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(memoryAccessToken ? { Authorization: `Bearer ${memoryAccessToken}` } : {}),
    ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    ...(memoryGeoCoords
      ? {
          'X-Geo-Lat': String(memoryGeoCoords.lat),
          'X-Geo-Lng': String(memoryGeoCoords.lng),
          ...(memoryGeoCoords.accuracyMeters !== undefined &&
          memoryGeoCoords.accuracyMeters !== null
            ? { 'X-Geo-Accuracy': String(memoryGeoCoords.accuracyMeters) }
            : {}),
        }
      : {}),
    ...(headers as Record<string, string> | undefined),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    body,
    credentials: 'include',
    headers: requestHeaders,
  });

  if (response.status === 401 && !skipAuthRetry && !path.startsWith('/api/auth/login')) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAuthRetry: true });
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const err = payload?.error;
    const message =
      (typeof err === 'object' && err && 'message' in err ? String(err.message) : null) ??
      (typeof err === 'string'
        ? `API server mismatch (${err}). Ensure PracharSetu API server is running.`
        : `Unable to reach PracharSetu API server (${response.status})`);
    throw new ApiError(
      response.status,
      (typeof err === 'object' && err && 'code' in err ? String(err.code) : null) ??
        'REQUEST_FAILED',
      message,
      typeof err === 'object' && err ? err.details : undefined,
    );
  }

  return {
    data: payload.data as T,
    meta: payload.meta,
  };
}
