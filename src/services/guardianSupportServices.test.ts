import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import * as tokenStorage from './token-storage'
import { listMyAnnouncements, confirmReadReceipt } from './myAnnouncementsService'
import { acceptGuardianInvite, redeemGuardianInvite } from './guardianOnboardingService'
import { listAuditLogs, listErrorLogs, toggleErrorLogStatus } from './supportService'

vi.mock('./apiClient')
vi.mock('./token-storage')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('myAnnouncementsService', () => {
  it('lists with pagination', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 50, total: 0 },
    })
    await listMyAnnouncements({ pageSize: 50 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/my-announcements?pageSize=50')
  })

  it('confirms a read receipt via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue(undefined as never)
    await confirmReadReceipt('a-1')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/my-announcements/a-1/read-receipt', {
      method: 'POST',
    })
  })
})

describe('guardianOnboardingService', () => {
  it('accepts an invite (public) and stores the tokens', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({
      accessToken: 'a',
      refreshToken: 'r',
    } as never)
    await acceptGuardianInvite({ token: 't', name: 'N', email: 'e@x.dev', password: 'secret1' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/guardian-invites/accept', {
      method: 'POST',
      body: { token: 't', name: 'N', email: 'e@x.dev', password: 'secret1' },
      auth: false,
    })
    expect(tokenStorage.setTokens).toHaveBeenCalledWith({ accessToken: 'a', refreshToken: 'r' })
  })

  it('redeems an invite via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue(undefined as never)
    await redeemGuardianInvite('code-1')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/guardian-invites/redeem', {
      method: 'POST',
      body: { token: 'code-1' },
    })
  })
})

describe('supportService', () => {
  it('lists audit logs with action + entity filters', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listAuditLogs({ page: 1, pageSize: 20, action: 'Student.create', entity: 'Student' })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/support/audit-logs?page=1&pageSize=20&action=Student.create&entity=Student',
    )
  })

  it('lists error logs with severity filter', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listErrorLogs({ severity: 'error' })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/support/error-logs?severity=error')
  })

  it('toggles error-log status via PATCH', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await toggleErrorLogStatus('e-1', 'closed')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/support/error-logs/e-1/status', {
      method: 'PATCH',
      body: { status: 'closed' },
    })
  })
})
