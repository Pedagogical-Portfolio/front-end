import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import { listMyChildren, listChildRecords } from './myChildrenService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('myChildrenService', () => {
  it('lists the guardian children', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue([] as never)
    await listMyChildren()
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/my-children')
  })

  it('lists records for all children when no studentId', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listChildRecords({ page: 1, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/my-children/records?page=1&pageSize=20',
    )
  })

  it('filters records by a specific child', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listChildRecords({ page: 1, pageSize: 20, studentIds: ['s-1'] })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/my-children/records?page=1&pageSize=20&studentIds=s-1',
    )
  })

  it('sends multiple selected children as a comma separated list', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listChildRecords({ page: 1, pageSize: 20, studentIds: ['s-1', 's-2'] })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/my-children/records?page=1&pageSize=20&studentIds=s-1%2Cs-2',
    )
  })

  it('omits the filter when no child is selected', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listChildRecords({ page: 1, pageSize: 20, studentIds: [] })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/my-children/records?page=1&pageSize=20',
    )
  })
})
