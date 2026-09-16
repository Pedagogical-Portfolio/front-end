import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listAnnouncements,
  createAnnouncement,
  getReadReceiptPanel,
} from './announcementsService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('announcementsService', () => {
  it('lists with pagination query', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listAnnouncements({ page: 1, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/announcements?page=1&pageSize=20')
  })

  it('creates via POST with the body', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createAnnouncement({ title: 'Reunião', body: 'Amanhã', requiresConfirmation: true })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/announcements', {
      method: 'POST',
      body: { title: 'Reunião', body: 'Amanhã', requiresConfirmation: true },
    })
  })

  it('fetches the read-receipt panel', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await getReadReceiptPanel('a-1')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/announcements/a-1/read-receipts')
  })
})
