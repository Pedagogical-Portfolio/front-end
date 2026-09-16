import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
  type TokenPair,
} from './token-storage'
import { triggerMaintenanceMode } from './maintenanceSignal'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

// Contrato de erro único da API (CLAUDE.md): { error: { code, message, ... } }.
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

// Lançado quando a sessão não pôde ser renovada — o AuthContext usa para
// deslogar. Estende ApiError para não escapar do tratamento genérico.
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

// Renovação single-flight: um 401 concorrente de várias requisições dispara
// apenas um refresh; todas aguardam o mesmo resultado.
let refreshPromise: Promise<TokenPair> | null = null

async function rawFetch(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {}
  // FormData (upload de arquivo) precisa que o navegador defina o próprio
  // Content-Type com o boundary do multipart — sobrescrever aqui ou
  // serializar como JSON quebraria o upload.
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

  // Sinal único, central: qualquer chamada (React Query ou direta) que
  // bater no modo de manutenção troca a tela inteira pra MaintenancePage —
  // não importa qual tela disparou a chamada nem se veio da flag do banco
  // ou de MAINTENANCE_MODE (env var), as duas levam ao mesmo código.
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

// Retorna só o `data` do envelope — uso padrão para recursos únicos.
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await requestEnvelope<T>(path, options)
  return envelope.data
}

// Mantém o `meta` — uso em endpoints de listagem paginada.
export async function apiRequestPaginated<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: PaginationMeta }> {
  const envelope = await requestEnvelope<T>(path, options)
  return { data: envelope.data, meta: envelope.meta as unknown as PaginationMeta }
}

// Download binário autenticado (relatório em PDF/DOCX) — não é JSON, então
// não passa por requestEnvelope; ainda assim precisa do header de auth e
// da mesma renovação de sessão em caso de 401.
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
