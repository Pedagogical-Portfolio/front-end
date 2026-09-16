import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listGuardianLinks,
  createGuardianLink,
  createGuardianInvite,
  toggleGuardianLinkStatus,
} from './guardianLinksService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('guardianLinksService', () => {
  it('lists with pagination query', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listGuardianLinks({ page: 1, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/guardian-links?page=1&pageSize=20')
  })

  it('creates a direct link via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createGuardianLink({ studentId: 's-1', guardianEmail: 'r@e.dev' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/guardian-links', {
      method: 'POST',
      body: { studentId: 's-1', guardianEmail: 'r@e.dev' },
    })
  })

  it('generates an invite via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createGuardianInvite('s-1')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/guardian-invites', {
      method: 'POST',
      body: { studentId: 's-1' },
    })
  })

  it('toggles link status', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await toggleGuardianLinkStatus('g-1', 'inactive')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/guardian-links/g-1/status', {
      method: 'PATCH',
      body: { status: 'inactive' },
    })
  })
})
