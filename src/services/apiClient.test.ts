import { describe, it, expect, vi, beforeEach } from 'vitest'
import { apiRequest, ApiError, SessionExpiredError } from './apiClient'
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

  // Por último de propósito: o sinal de manutenção é global e não tem
  // "reset" (mesmo comportamento do app real — uma vez detectado, a app
  // inteira troca pra MaintenancePage, sem volta sem recarregar a
  // página), então deixa esse estado "ligado" pros testes seguintes deste
  // arquivo, se houvesse algum depois.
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
