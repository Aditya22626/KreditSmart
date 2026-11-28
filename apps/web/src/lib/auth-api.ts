export const API = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '') + '/api/v1';
export type Account = { id: string; email: string; displayName: string | null; role: 'USER' | 'ADMIN'; emailVerifiedAt: string | null; createdAt: string };
export type Session = { id: string; current: boolean; createdAt: string; expiresAt: string };
export class ApiError extends Error { constructor(public status: number) { super(`Request failed (${status})`); } }
async function raw<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const res = await fetch(`${API}${path}`, { method, credentials: 'include', cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  if (!res.ok) throw new ApiError(res.status);
  const result = await res.json() as { data: T }; return result.data;
}
let pendingRefresh: Promise<unknown> | undefined;
function refresh() {
  if (!pendingRefresh) pendingRefresh = raw('/auth/refresh', 'POST').finally(() => { pendingRefresh = undefined; });
  return pendingRefresh;
}
export async function api<T>(path: string, method = 'GET', body?: object, retry = false): Promise<T> {
  try { return await raw<T>(path, method, body); }
  catch (e) {
    if (!retry || !(e instanceof ApiError) || e.status !== 401) throw e;
    await refresh(); return raw<T>(path, method, body);
  }
}
export function errorMessage(error: unknown, fallback = 'Unable to complete this request. Try again.') {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Too many attempts. Please try again in a minute.';
    if (error.status >= 500) return 'The service is unavailable. Please try again.';
    if (error.status === 403) return 'This request is not permitted. Check the configured website origin.';
  }
  return fallback;
}
