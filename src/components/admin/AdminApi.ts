export interface AdminUserInfo {
  id: number;
  email: string;
  fullName: string;
  roleName: string;
  roleLabel: string;
  permissions: string[];
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  envPasscodeActive: boolean;
  authenticated: boolean;
  user: AdminUserInfo | null;
}

export async function adminFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api/admin${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const errJson = (await res.json()) as { error?: string };
      throw new Error(errJson.error || `Request failed (${res.status})`);
    }
    throw new Error(`Request failed (${res.status})`);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export async function uploadAdminImage(file: File, token: string): Promise<string> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await adminFetch<{ url: string }>('/upload', token, {
    method: 'POST',
    body: fd,
  });
  return res.url;
}
