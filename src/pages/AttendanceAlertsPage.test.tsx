import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AttendanceAlertsPage } from './AttendanceAlertsPage'
import * as attendanceAlertsService from '@/services/attendanceAlertsService'
import type { AttendanceAlert } from '@/services/attendanceAlertsService'

vi.mock('@/services/attendanceAlertsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/attendanceAlertsService')>()),
  listAttendanceAlerts: vi.fn(),
}))

function makeAlert(overrides: Partial<AttendanceAlert> = {}): AttendanceAlert {
  return {
    id: 'alert-1',
    studentId: 's-1',
    studentName: 'Maria Silva',
    contactPhone: '(31) 98765-4321',
    classroomId: 'c-1',
    classroomName: 'Jardim II',
    termLabel: '1ª Etapa',
    type: 'consecutive_absences',
    absenceCount: 5,
    anchorDate: '2026-03-02',
    lastAbsenceDate: '2026-03-06',
    status: 'active',
    createdAt: '2026-03-06T10:00:00.000Z',
    ...overrides,
  }
}

function renderPage(initialPath = '/alertas-de-faltas') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AttendanceAlertsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(attendanceAlertsService.listAttendanceAlerts).mockResolvedValue({
    data: [
      makeAlert(),
      makeAlert({
        id: 'alert-2',
        studentName: 'João Pedro',
        contactPhone: null,
        type: 'term_absences',
        absenceCount: 10,
        anchorDate: '2026-02-02',
      }),
    ],
    meta: { page: 1, pageSize: 20, total: 2 },
  })
})

describe('AttendanceAlertsPage', () => {
  it('shows student, classroom, kind, number of absences and the family phone for each alert', async () => {
    renderPage()

    const row = (await screen.findByText('Maria Silva')).closest('tr') as HTMLElement
    expect(within(row).getByText('Jardim II')).toBeInTheDocument()
    expect(within(row).getByText('Faltas seguidas')).toBeInTheDocument()
    expect(within(row).getByText('5 faltas')).toBeInTheDocument()
    expect(within(row).getByText('de 02/03/2026 a 06/03/2026')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: '(31) 98765-4321' })).toHaveAttribute(
      'href',
      'tel:31987654321',
    )
  })

  it('describes the accumulated absences by term and says when there is no phone to call', async () => {
    renderPage()

    const row = (await screen.findByText('João Pedro')).closest('tr') as HTMLElement
    expect(within(row).getByText('Faltas na etapa')).toBeInTheDocument()
    expect(within(row).getByText('10 faltas')).toBeInTheDocument()
    expect(within(row).getByText('na 1ª Etapa')).toBeInTheDocument()
    expect(within(row).getByText('Sem número de contato')).toBeInTheDocument()
  })

  it('opens on the active alerts and asks the API only for them', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(attendanceAlertsService.listAttendanceAlerts).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'active' }),
    )
  })

  it('lets the user look at the closed alerts, and at all of them', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.selectOptions(screen.getByLabelText('Filtrar por status'), 'resolved')
    await vi.waitFor(() =>
      expect(attendanceAlertsService.listAttendanceAlerts).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'resolved' }),
      ),
    )

    await userEvent.selectOptions(screen.getByLabelText('Filtrar por status'), 'all')
    await vi.waitFor(() =>
      expect(attendanceAlertsService.listAttendanceAlerts).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: undefined }),
      ),
    )
  })

  it('explains the empty state when there is no active alert', async () => {
    vi.mocked(attendanceAlertsService.listAttendanceAlerts).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    renderPage()

    expect(await screen.findByText('Nenhum alerta de faltas')).toBeInTheDocument()
  })

  it('shows the failure instead of an empty list', async () => {
    vi.mocked(attendanceAlertsService.listAttendanceAlerts).mockRejectedValue(new Error('offline'))
    renderPage()

    expect(await screen.findByText('Não foi possível carregar os alertas')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
  })
})
