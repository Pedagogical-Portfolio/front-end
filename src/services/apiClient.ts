import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
  type TokenPair,
} from './token-storage'
import { triggerMaintenanceMode } from './maintenanceSignal'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export interface ApiErrorDetail {
  field: string
  issue: string
}

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details?: ApiErrorDetail[]
  readonly requestId?: string

  constructor(
    status: number,
    body: { code?: string; message?: string; details?: ApiErrorDetail[]; requestId?: string },
  ) {
    super(body.message ?? 'Erro inesperado')
    this.name = 'ApiError'
    this.status = status
    this.code = body.code ?? 'UNKNOWN'
    this.details = body.details
    this.requestId = body.requestId
  }
}

export class SessionExpiredError extends ApiError {
  constructor() {
    super(401, { code: 'SESSION_EXPIRED', message: 'Sessão expirada' })
    this.name = 'SessionExpiredError'
  }
}

interface Envelope<T> {
  data: T
  meta?: Record<string, unknown>
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
}

interface RequestOptions {
  method?: string
  body?: unknown
  auth?: boolean
  signal?: AbortSignal
}

// Single-flight: vários 401 concorrentes disparam um único refresh.
let refreshPromise: Promise<TokenPair> | null = null

async function rawFetch(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {}
  // FormData: o navegador define o Content-Type com o boundary do multipart.
  const isFormData = options.body instanceof FormData
  if (options.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }
  if (options.auth !== false) {
    const token = getAccessToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  return fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body:
      options.body === undefined
        ? undefined
        : isFormData
          ? (options.body as FormData)
          : JSON.stringify(options.body),
    signal: options.signal,
  })
}

async function performRefresh(): Promise<TokenPair> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) throw new SessionExpiredError()

  const response = await rawFetch('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
    auth: false,
  })

  if (!response.ok) {
    clearTokens()
    throw new SessionExpiredError()
  }

  const envelope = (await response.json()) as Envelope<TokenPair>
  setTokens(envelope.data)
  return envelope.data
}

function refreshTokens(): Promise<TokenPair> {
  refreshPromise ??= performRefresh().finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

async function parseError(response: Response): Promise<ApiError> {
  let body: { error?: ApiError } = {}
  try {
    body = (await response.json()) as { error?: ApiError }
  } catch {
    // resposta sem corpo JSON (ex.: 500 puro) — mantém o objeto vazio
  }
  const error = new ApiError(response.status, body.error ?? {})

  // Qualquer chamada que bater no modo de manutenção troca a tela inteira.
  if (error.code === 'MAINTENANCE_MODE') {
    triggerMaintenanceMode(error.message)
  }

  return error
}

async function requestEnvelope<T>(path: string, options: RequestOptions): Promise<Envelope<T>> {
  let response = await rawFetch(path, options)

  const isAuthRoute = path.startsWith('/auth/')
  if (response.status === 401 && options.auth !== false && !isAuthRoute) {
    await refreshTokens() // lança SessionExpiredError se não renovar
    response = await rawFetch(path, options)
  }

  if (!response.ok) {
    throw await parseError(response)
  }

  if (response.status === 204) {
    return { data: undefined as T }
  }

  return (await response.json()) as Envelope<T>
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await requestEnvelope<T>(path, options)
  return envelope.data
}

export async function apiRequestPaginated<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: PaginationMeta }> {
  const envelope = await requestEnvelope<T>(path, options)
  return { data: envelope.data, meta: envelope.meta as unknown as PaginationMeta }
}

export async function apiDownload(path: string): Promise<Blob> {
  let response = await rawFetch(path, {})

  if (response.status === 401) {
    await refreshTokens()
    response = await rawFetch(path, {})
  }

  if (!response.ok) {
    throw await parseError(response)
  }

  return response.blob()
}
