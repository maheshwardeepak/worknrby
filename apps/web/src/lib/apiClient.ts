export interface AuthPayload {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  accountType: string | null
}

export function readAuth(): AuthPayload {
  try {
    const raw = localStorage.getItem('auth')
    if (raw) return JSON.parse(raw) as AuthPayload
  } catch {
    /* ignore */
  }
  return { accessToken: null, refreshToken: null, userId: null, accountType: null }
}

export function authHeaders(includeJson = true): Record<string, string> {
  const auth = readAuth()
  const headers: Record<string, string> = {}
  if (includeJson) headers['Content-Type'] = 'application/json'
  if (auth.accessToken) headers.Authorization = `Bearer ${auth.accessToken}`
  return headers
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function parseApiErrorBody(data: unknown, fallback: string): string {
  if (Array.isArray((data as { message?: unknown })?.message)) {
    return ((data as { message: string[] }).message).join('. ')
  }
  return (data as { message?: string })?.message || fallback
}

type ApiFetchOptions = RequestInit & {
  /** Redirect to /signin on 401 (default true for authenticated calls) */
  redirectOn401?: boolean
  /** Include Content-Type: application/json (default true) */
  json?: boolean
}

async function request<T>(url: string, options: ApiFetchOptions = {}): Promise<T> {
  const { redirectOn401 = true, json = true, headers, ...rest } = options
  const res = await fetch(url, {
    ...rest,
    headers: { ...authHeaders(json), ...(headers as Record<string, string>) },
  })

  if (res.status === 401 && redirectOn401) {
    localStorage.removeItem('auth')
    window.location.href = '/signin'
    throw new ApiError('Session expired', 401)
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(parseApiErrorBody(data, res.statusText) || 'Request failed', res.status, data)
  }
  return data as T
}

/** Authenticated JSON request (default) */
export async function apiFetch<T = unknown>(url: string, options: ApiFetchOptions = {}): Promise<T> {
  return request<T>(url, options)
}

/** Public JSON request — no auth header, no 401 redirect */
export async function apiFetchPublic<T = unknown>(url: string, options: Omit<ApiFetchOptions, 'redirectOn401'> = {}): Promise<T> {
  const { json = true, headers, ...rest } = options
  const res = await fetch(url, {
    ...rest,
    headers: {
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      ...(headers as Record<string, string>),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(parseApiErrorBody(data, res.statusText) || 'Request failed', res.status, data)
  }
  return data as T
}

export function apiGet<T>(url: string, options?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(url, { ...options, method: 'GET' })
}

export function apiPost<T>(url: string, body?: unknown, options?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(url, { ...options, method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined })
}

export function apiPut<T>(url: string, body?: unknown, options?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(url, { ...options, method: 'PUT', body: body !== undefined ? JSON.stringify(body) : undefined })
}

export function apiDelete<T>(url: string, options?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(url, { ...options, method: 'DELETE' })
}

/** Authenticated request using an explicit bearer token (e.g. admin) — no 401 redirect */
export function apiFetchWithToken<T>(token: string, url: string, options: ApiFetchOptions = {}): Promise<T> {
  return apiFetch<T>(url, {
    ...options,
    redirectOn401: false,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers as Record<string, string> | undefined) },
  })
}

/** GET that returns null on 404 instead of throwing */
export async function apiGetOptional<T>(url: string, options?: ApiFetchOptions): Promise<T | null> {
  try {
    return await apiGet<T>(url, options)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}
