import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { apiRequest, ApiError, SessionExpiredError, wakeApi } from './apiClient'
import * as tokenStorage from './token-storage'
import { getMaintenanceModeSnapshot } from './maintenanceSignal'

vi.mock('./token-storage')

const mockedFetch = vi.fn()
vi.stubGlobal('fetch', mockedFetch)

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

beforeEach(() => {
  mockedFetch.mockReset()
  vi.mocked(tokenStorage.getAccessToken).mockReturnValue('access-1')
  vi.mocked(tokenStorage.getRefreshToken).mockReturnValue('refresh-1')
  vi.mocked(tokenStorage.setTokens).mockReset()
  vi.mocked(tokenStorage.clearTokens).mockReset()
})

describe('apiClient', () => {
  it('unwraps the { data } envelope and attaches the bearer token', async () => {
    mockedFetch.mockResolvedValueOnce(jsonResponse(200, { data: { id: 'abc' } }))

    const result = await apiRequest<{ id: string }>('/students/abc')

    expect(result).toEqual({ id: 'abc' })
    const [, init] = mockedFetch.mock.calls[0]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-1')
  })

  it('throws a typed ApiError from the error contract', async () => {
    const errorBody = { error: { code: 'VALIDATION_ERROR', message: 'Campo inválido' } }
    mockedFetch
      .mockResolvedValueOnce(jsonResponse(400, errorBody))
      .mockResolvedValueOnce(jsonResponse(400, errorBody))

    await expect(apiRequest('/students', { method: 'POST', body: {} })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Campo inválido',
    })
    await expect(apiRequest('/students', { method: 'POST', body: {} })).rejects.toBeInstanceOf(
      ApiError,
    )
  })

  it('refreshes once on 401 and retries the original request', async () => {
    mockedFetch
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHORIZED' } }))
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { accessToken: 'access-2', refreshToken: 'refresh-2' } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: 'abc' } }))

    const result = await apiRequest<{ id: string }>('/students/abc')

    expect(result).toEqual({ id: 'abc' })
    expect(mockedFetch).toHaveBeenCalledTimes(3)
    expect(tokenStorage.setTokens).toHaveBeenCalledWith({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    })
  })

  it('clears tokens and throws SessionExpiredError when refresh fails', async () => {
    mockedFetch
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHORIZED' } }))
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHORIZED' } }))

    await expect(apiRequest('/students/abc')).rejects.toBeInstanceOf(SessionExpiredError)
    expect(tokenStorage.clearTokens).toHaveBeenCalled()
  })

  // Por último: o sinal de manutenção é global e não tem reset.
  it('triggers the maintenance signal on a MAINTENANCE_MODE error, regardless of which screen called it', async () => {
    const errorBody = {
      error: { code: 'MAINTENANCE_MODE', message: 'Voltamos às 15h.' },
    }
    mockedFetch.mockResolvedValueOnce(jsonResponse(503, errorBody))

    await expect(apiRequest('/students')).rejects.toMatchObject({ code: 'MAINTENANCE_MODE' })

    expect(getMaintenanceModeSnapshot()).toEqual({
      active: true,
      message: 'Voltamos às 15h.',
    })
  })
})

describe('apiClient while the API is waking up or a request hangs', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('retries a read silently after a network failure', async () => {
    mockedFetch
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(200, { data: 'ok' }))

    const read = apiRequest('/students')
    await vi.advanceTimersByTimeAsync(2_000)

    await expect(read).resolves.toBe('ok')
    expect(mockedFetch).toHaveBeenCalledTimes(2)
  })

  it('retries a read silently while the hosting gateway answers 502', async () => {
    mockedFetch
      .mockResolvedValueOnce(jsonResponse(502, {}))
      .mockResolvedValueOnce(jsonResponse(200, { data: 'ok' }))

    const read = apiRequest('/students')
    await vi.advanceTimersByTimeAsync(2_000)

    await expect(read).resolves.toBe('ok')
  })

  it('gives up on a hung read and tries again', async () => {
    mockedFetch
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))
          }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: 'ok' }))

    const read = apiRequest('/students')
    await vi.advanceTimersByTimeAsync(27_000)

    await expect(read).resolves.toBe('ok')
    expect(mockedFetch).toHaveBeenCalledTimes(2)
  })

  it('stops retrying a read after the last attempt', async () => {
    mockedFetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const assertion = expect(apiRequest('/students')).rejects.toBeInstanceOf(TypeError)
    await vi.advanceTimersByTimeAsync(10_000)
    await assertion

    expect(mockedFetch).toHaveBeenCalledTimes(3)
  })

  it('never resends a write, which could record it twice', async () => {
    mockedFetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const assertion = expect(apiRequest('/students', { method: 'POST', body: {} })).rejects.toBeInstanceOf(
      TypeError,
    )
    await vi.advanceTimersByTimeAsync(10_000)
    await assertion

    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  it('holds a write until the API answers, then sends it once', async () => {
    let answerHealth: (response: Response) => void = () => {}
    mockedFetch
      .mockImplementationOnce(() => new Promise((resolve) => (answerHealth = resolve)))
      .mockResolvedValueOnce(jsonResponse(201, { data: 'created' }))

    void wakeApi()
    const write = apiRequest('/students', { method: 'POST', body: {} })
    await vi.advanceTimersByTimeAsync(1_000)
    expect(mockedFetch).toHaveBeenCalledTimes(1)

    answerHealth(jsonResponse(200, {}))

    await expect(write).resolves.toBe('created')
    expect(mockedFetch).toHaveBeenCalledTimes(2)
    expect(String(mockedFetch.mock.calls[0][0])).toContain('/health')
  })

  it('wakeApi never rejects, even if the API does not come back', async () => {
    mockedFetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const wake = wakeApi()
    await vi.advanceTimersByTimeAsync(120_000)

    await expect(wake).resolves.toBeUndefined()
  })
})
