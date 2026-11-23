/** Minimal API client for phase 0 (packages/api-client is generated from OpenAPI in phase 1). */
export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
}

export class ApiError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
}

let accessToken: string | null = null;
/** Tokens live in memory only (section 15); refresh via httpOnly cookie is a phase-1 item. */
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept-Language', document.documentElement.lang || 'ar');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.json !== undefined) headers.set('Content-Type', 'application/json');
  const res = await fetch(`/v1${path}`, { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body ?? { type: 'about:blank', title: res.statusText, status: res.status, code: 'INTERNAL' });
  return body as T;
}

export interface Membership {
  id: string;
  organizationId: string;
  organization?: { name: { ar: string; en: string | null; ckb: string | null }; slug: string };
  role: 'OWNER' | 'MANAGER' | 'HEAD_COACH' | 'COACH' | 'NUTRITIONIST' | 'RECEPTION' | 'MEMBER' | 'PLATFORM_ADMIN';
  branchIds: string[];
}
export interface MeResponse {
  user: { id: string; displayName: string; phoneE164: string | null; email: string | null; locale: 'ar' | 'en' | 'ckb' };
  memberships: Membership[];
}
export interface VerifyResponse extends MeResponse {
  accessToken: string;
  refreshToken: string;
}
