import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardFilters, type DashboardFilterState } from './DashboardFilters'
import * as classroomsService from '@/services/classroomsService'
import * as teachersService from '@/services/teachersService'
import * as academicYearsService from '@/services/academicYearsService'

vi.mock('@/services/classroomsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/academicYearsService')

function renderFilters(onChange: (value: DashboardFilterState) => void) {
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(teachersService.listTeachers).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [
      {
        id: 'ay-1',
        schoolId: 'school-1',
        year: 2026,
        startDate: '2026-02-02T00:00:00.000Z',
        endDate: '2026-12-18T00:00:00.000Z',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const initial: DashboardFilterState = { from: '', to: '', classroomIds: [], teacherIds: [] }
  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardFilters value={initial} onChange={onChange} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  // Só a Date é congelada — setTimeout/microtasks seguem reais, senão o
  // React Query (e o userEvent, que espera timers reais) trava esperando
  // uma promise que nunca resolve.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-07-20T12:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

// Os atalhos (Este mês, bimestre...) ficam dentro do popover do
// DateRangePicker — é preciso abrir o gatilho antes de clicar neles.
async function openDateRangePicker(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Todo o período' }))
}

describe('DashboardFilters', () => {
  it('"Este mês" sets the range from day 1 of the current month to today', async () => {
    const onChange = vi.fn()
    renderFilters(onChange)
    const user = userEvent.setup()

    await openDateRangePicker(user)
    await user.click(screen.getByRole('button', { name: 'Este mês' }))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-07-01', to: '2026-07-20' }),
    )
  })

  it('"Este bimestre" starts on an even calendar month boundary', async () => {
    const onChange = vi.fn()
    renderFilters(onChange)
    const user = userEvent.setup()

    await openDateRangePicker(user)
    await user.click(screen.getByRole('button', { name: 'Este bimestre' }))

    // Julho (mês 6, zero-indexed) cai no bimestre jul-ago → começa em julho.
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-07-01', to: '2026-07-20' }),
    )
  })

  it('"Este ano letivo" uses the school academic year bounds, not the calendar year', async () => {
    const onChange = vi.fn()
    renderFilters(onChange)
    await screen.findByText('Todas as turmas')
    const user = userEvent.setup()

    await openDateRangePicker(user)
    await user.click(screen.getByRole('button', { name: 'Este ano letivo' }))

    // Começa em fevereiro (ciclo letivo real), não em 1º de janeiro.
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-02-02', to: '2026-07-20' }),
    )
  })
})
