import { API_URL } from '../config';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

const TOO_SLOW = 'The server is taking too long to answer. Check your connection and try again.';

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setApiToken(value: string | null): void {
  token = value;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  skipAuthRedirect?: boolean;
};

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const sentToken = token;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;
  const hasBody = opts.body !== undefined || opts.form !== undefined;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.form ? 120_000 : 30_000);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (hasBody ? 'POST' : 'GET'),
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timer);
    if (controller.signal.aborted) throw new ApiError(408, TOO_SLOW);
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  const data: unknown = await res.json().catch(() => null);
  clearTimeout(timer);
  if (controller.signal.aborted) throw new ApiError(408, TOO_SLOW);
  if (!res.ok) {
    if (res.status === 401 && !opts.skipAuthRedirect && sentToken) onUnauthorized?.();
    const message =
      (data as { error?: unknown } | null)?.error && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : res.status === 403
          ? "You don't have access to this."
          : `Something went wrong (${res.status}).`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export function imageSource(path: string): { uri: string; headers?: Record<string, string> } {
  return { uri: `${API_URL}${path}`, headers: token ? { Authorization: `Bearer ${token}` } : undefined };
}
