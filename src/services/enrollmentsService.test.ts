import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listEnrollments,
  createEnrollment,
  toggleEnrollmentStatus,
} from './enrollmentsService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('enrollmentsService', () => {
  it('lists with pagination query', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 2, pageSize: 20, total: 0 },
    })
    await listEnrollments({ page: 2, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/enrollments?page=2&pageSize=20')
  })

  it('creates via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createEnrollment({ studentId: 's-1', classroomId: 'c-1', startDate: '2026-02-01' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/enrollments', {
      method: 'POST',
      body: { studentId: 's-1', classroomId: 'c-1', startDate: '2026-02-01' },
    })
  })

  it('toggles status', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await toggleEnrollmentStatus('e-1', 'inactive')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/enrollments/e-1/status', {
      method: 'PATCH',
      body: { status: 'inactive' },
    })
  })
})
