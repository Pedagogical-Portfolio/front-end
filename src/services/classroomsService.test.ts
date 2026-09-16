import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listClassrooms,
  createClassroom,
  updateClassroom,
  toggleClassroomStatus,
} from './classroomsService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('classroomsService', () => {
  it('lists with pagination query', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listClassrooms({ page: 1, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/classrooms?page=1&pageSize=20')
  })

  it('includes search and status in the query when provided', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 10, total: 0 },
    })
    await listClassrooms({ page: 1, pageSize: 10, search: 'zebra', status: 'inactive' })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/classrooms?page=1&pageSize=10&search=zebra&status=inactive',
    )
  })

  it('creates via POST with academicYearId', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createClassroom({ name: 'Maternal II', academicYearId: 'ay-1' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/classrooms', {
      method: 'POST',
      body: { name: 'Maternal II', academicYearId: 'ay-1' },
    })
  })

  it('updates via PATCH', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await updateClassroom('c-1', { name: 'Nova' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/classrooms/c-1', {
      method: 'PATCH',
      body: { name: 'Nova' },
    })
  })

  it('toggles status', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await toggleClassroomStatus('c-1', 'inactive')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/classrooms/c-1/status', {
      method: 'PATCH',
      body: { status: 'inactive' },
    })
  })
})
