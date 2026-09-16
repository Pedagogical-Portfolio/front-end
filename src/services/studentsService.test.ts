import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listStudents,
  createStudent,
  updateStudent,
  toggleStudentStatus,
} from './studentsService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('studentsService', () => {
  it('lists with pagination query params', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 2, pageSize: 20, total: 0 },
    })

    await listStudents({ page: 2, pageSize: 20 })

    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/students?page=2&pageSize=20')
  })

  it('omits the query string when no params are given', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })

    await listStudents()

    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/students')
  })

  it('creates via POST with the body', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)

    await createStudent({ name: 'Aluno Teste', dateOfBirth: '2019-05-01', imageConsentGiven: true })

    expect(apiClient.apiRequest).toHaveBeenCalledWith('/students', {
      method: 'POST',
      body: { name: 'Aluno Teste', dateOfBirth: '2019-05-01', imageConsentGiven: true },
    })
  })

  it('updates via PATCH on the resource', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)

    await updateStudent('student-1', { name: 'Novo Nome' })

    expect(apiClient.apiRequest).toHaveBeenCalledWith('/students/student-1', {
      method: 'PATCH',
      body: { name: 'Novo Nome' },
    })
  })

  it('toggles status via the dedicated endpoint', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)

    await toggleStudentStatus('student-1', 'inactive')

    expect(apiClient.apiRequest).toHaveBeenCalledWith('/students/student-1/status', {
      method: 'PATCH',
      body: { status: 'inactive' },
    })
  })
})
