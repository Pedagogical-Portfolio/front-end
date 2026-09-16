import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  toggleAcademicYearStatus,
} from './academicYearsService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('academicYearsService', () => {
  it('lists with pagination query', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    await listAcademicYears({ pageSize: 100 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/academic-years?pageSize=100')
  })

  it('creates via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createAcademicYear({ year: 2026, startDate: '2026-02-01', endDate: '2026-12-15' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/academic-years', {
      method: 'POST',
      body: { year: 2026, startDate: '2026-02-01', endDate: '2026-12-15' },
    })
  })

  it('updates via PATCH', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await updateAcademicYear('ay-1', { year: 2027 })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/academic-years/ay-1', {
      method: 'PATCH',
      body: { year: 2027 },
    })
  })

  it('toggles status', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await toggleAcademicYearStatus('ay-1', 'inactive')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/academic-years/ay-1/status', {
      method: 'PATCH',
      body: { status: 'inactive' },
    })
  })
})
