import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import {
  listTeacherAssignments,
  createTeacherAssignments,
  toggleTeacherAssignmentStatus,
} from './teacherAssignmentsService'
import { listTeachers, createTeacher } from './teachersService'
import { revokeInvite } from './invitesService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('teachersService', () => {
  it('lists teachers with pagination', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    await listTeachers({ pageSize: 100 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/teachers?pageSize=100')
  })

  it('creates a teacher via POST (same flow as Coordinator creation)', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await createTeacher({ name: 'Kaiky Pires', email: 'p@e.dev', phone: '(11) 98765-3042' })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/teachers', {
      method: 'POST',
      body: { name: 'Kaiky Pires', email: 'p@e.dev', phone: '(11) 98765-3042' },
    })
  })
})

describe('invitesService', () => {
  it('revokes an invite via PATCH', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await revokeInvite('i-1')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/invites/i-1/revoke', { method: 'PATCH' })
  })
})

describe('teacherAssignmentsService', () => {
  it('lists with pagination', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listTeacherAssignments({ page: 1, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/teacher-assignments?page=1&pageSize=20',
    )
  })

  it('creates several classrooms at once via the batch endpoint', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue([] as never)
    await createTeacherAssignments({ teacherId: 't-1', classroomIds: ['c-1', 'c-2'] })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/teacher-assignments/batch', {
      method: 'POST',
      body: { teacherId: 't-1', classroomIds: ['c-1', 'c-2'] },
    })
  })

  it('toggles status', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue({} as never)
    await toggleTeacherAssignmentStatus('ta-1', 'inactive')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/teacher-assignments/ta-1/status', {
      method: 'PATCH',
      body: { status: 'inactive' },
    })
  })
})
