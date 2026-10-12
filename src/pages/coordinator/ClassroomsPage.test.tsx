import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ClassroomsPage } from './ClassroomsPage'
import * as classroomsService from '@/services/classroomsService'
import * as academicYearsService from '@/services/academicYearsService'
import type { Classroom } from '@/services/classroomsService'
import { currentSchoolYear } from '@/utils/schoolYear'

vi.mock('@/services/classroomsService')
vi.mock('@/services/academicYearsService')

function makeClassroom(overrides: Partial<Classroom> = {}): Classroom {
  return {
    id: 'c-1',
    name: 'Turma 203',
    academicYearId: 'ay-1',
    schoolId: 'school-1',
    dailyLogEnabled: false,
    status: 'active',
    createdAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ClassroomsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [
      {
        id: 'ay-1',
        schoolId: 'school-1',
        year: currentSchoolYear(),
        startDate: '2026-02-01T00:00:00.000Z',
        endDate: '2026-12-15T00:00:00.000Z',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('ClassroomsPage', () => {
  it('renders classrooms in a table with the resolved cycle year', async () => {
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [makeClassroom()],
      meta: { page: 1, pageSize: 10, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Turma 203')).toBeInTheDocument()
    expect(screen.getByText('2026')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Turma' })).toBeInTheDocument()
  })

  it('sends the debounced search term to the service', async () => {
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [makeClassroom()],
      meta: { page: 1, pageSize: 10, total: 1 },
    })

    renderPage()
    await screen.findByText('Turma 203')

    await userEvent.type(screen.getByLabelText('Buscar'), '203')

    await waitFor(() => {
      expect(classroomsService.listClassrooms).toHaveBeenCalledWith(
        expect.objectContaining({ search: '203' }),
      )
    })
  })
})
