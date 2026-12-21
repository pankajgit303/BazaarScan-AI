/** Tiny typed fetch wrapper. All calls go to same-origin /api (Nginx or Next proxy). */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { cache: 'no-store', ...init });
  } catch {
    throw new ApiError('Network error - check your connection', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = data?.details ? Object.values(data.details).flat().join(', ') : '';
    throw new ApiError(details || data?.message || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export const postJson = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
