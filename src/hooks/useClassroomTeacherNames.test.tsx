import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useClassroomTeacherNames } from './useClassroomTeacherNames'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as teachersService from '@/services/teachersService'

vi.mock('@/services/teacherAssignmentsService')
vi.mock('@/services/teachersService')

function teacher(id: string, name: string, status: string) {
  return {
    id,
    name,
    email: `${id}@escola.dev`,
    phone: null,
    schoolId: 'school-1',
    status,
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

function assignment(id: string, teacherId: string, classroomId: string) {
  return {
    id,
    teacherId,
    classroomId,
    schoolId: 'school-1',
    status: 'active' as const,
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('useClassroomTeacherNames', () => {
  it('marks a teacher whose account is inactive, so the classroom is seen as needing a new teacher', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [teacher('t-1', 'Ana', 'active'), teacher('t-2', 'Bruno', 'inactive')],
      meta: { page: 1, pageSize: 100, total: 2 },
    })
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [assignment('a-1', 't-1', 'c-1'), assignment('a-2', 't-2', 'c-2')],
      meta: { page: 1, pageSize: 100, total: 2 },
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    const { result } = renderHook(() => useClassroomTeacherNames(), { wrapper })

    await waitFor(() => expect(result.current.get('c-2')).toEqual(['Bruno (inativo)']))
    expect(result.current.get('c-1')).toEqual(['Ana'])
  })
})
