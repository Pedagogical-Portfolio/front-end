import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
  type TokenPair,
} from './token-storage'
import { triggerMaintenanceMode } from './maintenanceSignal'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

const READ_TIMEOUT_MS = 25_000
const READ_MAX_ATTEMPTS = 3
const RETRY_DELAY_MS = 1_500
const WAKE_TIMEOUT_MS = 90_000
// Respostas do proxy da hospedagem enquanto a API religa; o 503 fica de fora porque é o modo de manutenção.
const WAKING_GATEWAY_STATUSES = new Set([502, 504])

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

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

let wakePromise: Promise<void> | null = null

async function pollHealthUntilAnswered(): Promise<void> {
  const deadline = Date.now() + WAKE_TIMEOUT_MS
  while (Date.now() < deadline && !isOffline()) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS)
    try {
      const response = await fetch(`${BASE_URL}/health`, { signal: controller.signal })
      if (response.ok) return
    } catch {
      // API ainda religando: tenta de novo até o prazo acabar.
    } finally {
      clearTimeout(timer)
    }
    await delay(RETRY_DELAY_MS)
  }
}

// Nunca rejeita: a hospedagem gratuita desliga a API sem uso, e religar deve passar despercebido para quem usa.
export function wakeApi(): Promise<void> {
  wakePromise ??= pollHealthUntilAnswered().finally(() => {
    wakePromise = null
  })
  return wakePromise
}

async function fetchReadOnce(path: string, options: RequestOptions): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS)
  const abortFromCaller = () => controller.abort()
  options.signal?.addEventListener('abort', abortFromCaller)
  try {
    return await rawFetch(path, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', abortFromCaller)
  }
}

// Só leitura repete sozinha: reenviar uma escrita cuja resposta se perdeu poderia gravar duas vezes.
async function sendRead(path: string, options: RequestOptions): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    const canRetry = attempt < READ_MAX_ATTEMPTS && !isOffline()
    try {
      const response = await fetchReadOnce(path, options)
      if (!canRetry || !WAKING_GATEWAY_STATUSES.has(response.status)) return response
    } catch (error) {
      if (!canRetry || options.signal?.aborted) throw error
    }
    await delay(RETRY_DELAY_MS)
  }
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  if ((options.method ?? 'GET') === 'GET') return sendRead(path, options)
  // Escrita não repete, então espera a API responder antes de sair.
  if (wakePromise) await wakePromise
  return rawFetch(path, options)
}

async function performRefresh(): Promise<TokenPair> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) throw new SessionExpiredError()

  const response = await send('/auth/refresh', {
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
  let response = await send(path, options)

  const isAuthRoute = path.startsWith('/auth/')
  if (response.status === 401 && options.auth !== false && !isAuthRoute) {
    await refreshTokens() // lança SessionExpiredError se não renovar
    response = await send(path, options)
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
  let response = await send(path, {})

  if (response.status === 401) {
    await refreshTokens()
    response = await send(path, {})
  }

  if (!response.ok) {
    throw await parseError(response)
  }

  return response.blob()
}
