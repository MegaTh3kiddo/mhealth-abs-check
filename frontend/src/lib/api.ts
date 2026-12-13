const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getStoredTokens() {
  if (typeof window === 'undefined') return { accessToken: null, refreshToken: null, tenantId: null };
  return {
    accessToken: localStorage.getItem('pr_access_token'),
    refreshToken: localStorage.getItem('pr_refresh_token'),
    tenantId: localStorage.getItem('pr_tenant_id'),
  };
}

export function setStoredTokens(accessToken: string | null, refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  if (accessToken) localStorage.setItem('pr_access_token', accessToken);
  else localStorage.removeItem('pr_access_token');

  if (refreshToken !== undefined) {
    if (refreshToken) localStorage.setItem('pr_refresh_token', refreshToken);
    else localStorage.removeItem('pr_refresh_token');
  }
}

async function tryRefresh(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setStoredTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; tenantId?: string } = {},
): Promise<T> {
  const { accessToken, tenantId: storedTenant } = getStoredTokens();
  const headers = new Headers(options.headers || {});
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!options.skipAuth && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  const activeTenant = options.tenantId || storedTenant;
  if (activeTenant) {
    headers.set('x-tenant-id', activeTenant);
  }

  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !options.skipAuth) {
    const newAccess = await tryRefresh();
    if (newAccess) {
      headers.set('Authorization', `Bearer ${newAccess}`);
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: 'include',
      });
    }
  }

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      msg = Array.isArray(errBody.message) ? errBody.message.join(', ') : errBody.message || msg;
    } catch {
      // ignore
    }
    throw new ApiError(res.status, msg);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return (await res.text()) as unknown as T;
}

export function getApiBaseUrl() {
  return API_BASE;
}
