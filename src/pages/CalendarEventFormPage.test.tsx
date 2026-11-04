import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { CalendarEventFormPage } from './CalendarEventFormPage'
import { useAuth } from '@/hooks/useAuth'
import * as calendarEventsService from '@/services/calendarEventsService'
import * as classroomsService from '@/services/classroomsService'
import * as myClassroomsService from '@/services/myClassroomsService'
import type { CalendarEvent } from '@/services/calendarEventsService'
import type { AuthenticatedUser, UserRole } from '@/services/authService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})
vi.mock('@/hooks/useAuth')
vi.mock('@/services/calendarEventsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/calendarEventsService')>()
  return {
    ...actual,
    createCalendarEvent: vi.fn(),
    updateCalendarEvent: vi.fn(),
    fetchCalendarEvent: vi.fn(),
  }
})
vi.mock('@/services/classroomsService')
vi.mock('@/services/myClassroomsService')

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'event-1',
    schoolId: 'school-1',
    title: 'Festa junina',
    description: 'Traga um prato típico.',
    category: 'school_party',
    startDate: '2026-06-15T12:00:00.000Z',
    endDate: '2026-06-15T12:00:00.000Z',
    audienceScope: 'school',
    classroomIds: [],
    classroomNames: [],
    visibleToTeachers: true,
    visibleToGuardians: true,
    sourceType: 'manual',
    sourceId: null,
    createdById: 'coordinator-1',
    status: 'active',
    createdAt: '2026-05-01T00:00:00.000Z',
    ...overrides,
  }
}

function mockAuth(role: UserRole, userId = 'u-1') {
  const user: AuthenticatedUser = {
    userId,
    role,
    schoolId: 'school-1',
    mustChangePassword: false,
  }
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user,
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/calendario/novo" element={<CalendarEventFormPage />} />
            <Route path="/calendario/:eventId/editar" element={<CalendarEventFormPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [{ id: 'classroom-1', name: 'Jardim I', academicYearId: 'ay-1', schoolId: 'school-1', dailyLogEnabled: false, status: 'active', createdAt: '2026-01-01T00:00:00.000Z' }],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [{ id: 'classroom-1', name: 'Jardim I', academicYearId: 'ay-1', schoolId: 'school-1', dailyLogEnabled: false, status: 'active', createdAt: '2026-01-01T00:00:00.000Z' }],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('CalendarEventFormPage — load failure', () => {
  it('shows the failure instead of a blank form that could overwrite the event', async () => {
    mockAuth('coordinator')
    vi.mocked(calendarEventsService.fetchCalendarEvent).mockRejectedValue(new Error('offline'))

    renderAt('/calendario/event-1/editar')

    expect(await screen.findByText('Não foi possível carregar o evento')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeInTheDocument()
  })
})

describe('CalendarEventFormPage — coordinator/principal', () => {
  it('shows category and audience pickers and creates a school-wide event', async () => {
    mockAuth('coordinator', 'coordinator-1')
    vi.mocked(calendarEventsService.createCalendarEvent).mockResolvedValue(makeEvent())

    renderAt('/calendario/novo')

    await userEvent.type(screen.getByLabelText('Título'), 'Festa junina')
    await userEvent.selectOptions(screen.getByLabelText('Categoria'), 'school_party')
    await userEvent.type(screen.getByLabelText('Início'), '2026-06-15')
    await userEvent.type(screen.getByLabelText('Fim'), '2026-06-15')
    await userEvent.click(screen.getByRole('button', { name: 'Criar evento' }))

    expect(vi.mocked(calendarEventsService.createCalendarEvent).mock.calls[0][0]).toMatchObject({
      title: 'Festa junina',
      category: 'school_party',
      audienceScope: 'school',
      startDate: '2026-06-15',
      endDate: '2026-06-15',
    })
    expect(navigateMock).toHaveBeenCalledWith('/calendario')
  })

  it('requires at least one classroom when audience is "classrooms"', async () => {
    mockAuth('coordinator', 'coordinator-1')

    renderAt('/calendario/novo')

    await userEvent.type(screen.getByLabelText('Título'), 'Reunião de turma')
    await userEvent.selectOptions(screen.getByLabelText('Público-alvo'), 'classrooms')
    await userEvent.type(screen.getByLabelText('Início'), '2026-06-15')
    await userEvent.type(screen.getByLabelText('Fim'), '2026-06-15')
    await userEvent.click(screen.getByRole('button', { name: 'Criar evento' }))

    expect(calendarEventsService.createCalendarEvent).not.toHaveBeenCalled()
  })

  it('shows a read-only notice for a system-generated event instead of the form', async () => {
    mockAuth('coordinator', 'coordinator-1')
    vi.mocked(calendarEventsService.fetchCalendarEvent).mockResolvedValue(
      makeEvent({ sourceType: 'reportCycle' }),
    )

    renderAt('/calendario/event-1/editar')

    expect(
      await screen.findByText(/gerado automaticamente e não pode ser editado/),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument()
  })

  it('groups fields into "Quando"/"Quem vê" sections and shows the chosen category\'s color/icon in the closed field', async () => {
    mockAuth('coordinator', 'coordinator-1')

    const { container } = renderAt('/calendario/novo')

    expect(screen.getByText('Quando')).toBeInTheDocument()
    expect(screen.getByText('Quem vê')).toBeInTheDocument()

    const categorySelect = container.querySelector('select[name="category"]')
    expect(categorySelect).not.toBeNull()
    await userEvent.selectOptions(categorySelect!, 'school_party')

    const closedField = categorySelect!.parentElement?.querySelector('div[aria-hidden="true"]')
    expect(closedField).not.toBeNull()
    expect(closedField?.querySelector('.border-crayon-blue')).not.toBeNull()
    expect(closedField).toHaveTextContent('Festa/evento escolar')
  })

  it('lets the coordinator create a school-calendar event, locking audience to "Escola toda"', async () => {
    mockAuth('coordinator', 'coordinator-1')
    vi.mocked(calendarEventsService.createCalendarEvent).mockResolvedValue(
      makeEvent({ category: 'national_holiday', audienceScope: 'school' }),
    )

    renderAt('/calendario/novo')

    await userEvent.type(screen.getByLabelText('Título'), 'Independência do Brasil')
    await userEvent.selectOptions(screen.getByLabelText('Categoria'), 'national_holiday')
    await userEvent.type(screen.getByLabelText('Início'), '2026-09-07')
    await userEvent.type(screen.getByLabelText('Fim'), '2026-09-07')

    expect(screen.queryByLabelText('Público-alvo')).not.toBeInTheDocument()
    expect(
      screen.getByText('Eventos do calendário letivo valem para a escola toda, sem exceção de turma.'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Criar evento' }))

    expect(vi.mocked(calendarEventsService.createCalendarEvent).mock.calls[0][0]).toMatchObject({
      category: 'national_holiday',
      audienceScope: 'school',
    })
  })

  it('does not offer school-calendar categories to the principal', async () => {
    mockAuth('principal', 'principal-1')

    renderAt('/calendario/novo')

    const categorySelect = screen.getByLabelText('Categoria') as HTMLSelectElement
    const optionValues = Array.from(categorySelect.options).map((option) => option.value)
    expect(optionValues).not.toContain('national_holiday')
    expect(optionValues).toContain('important_date')
  })

  it('pre-fills the form when editing a manual event', async () => {
    mockAuth('coordinator', 'coordinator-1')
    vi.mocked(calendarEventsService.fetchCalendarEvent).mockResolvedValue(makeEvent())

    renderAt('/calendario/event-1/editar')

    expect(await screen.findByDisplayValue('Festa junina')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Traga um prato típico.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeInTheDocument()
  })
})

describe('CalendarEventFormPage — teacher', () => {
  it('hides category/audience/visibility pickers and forces "Data importante" for their own classroom', async () => {
    mockAuth('teacher', 'teacher-1')
    vi.mocked(calendarEventsService.createCalendarEvent).mockResolvedValue(makeEvent())

    renderAt('/calendario/novo')

    expect(screen.queryByLabelText('Categoria')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Público-alvo')).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Título'), 'Atividade externa')
    await userEvent.type(screen.getByLabelText('Início'), '2026-06-15')
    await userEvent.type(screen.getByLabelText('Fim'), '2026-06-15')
    await userEvent.click(screen.getByRole('button', { name: 'Turma(s)' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Jardim I' }))
    await userEvent.click(screen.getByRole('button', { name: 'Criar evento' }))

    expect(vi.mocked(calendarEventsService.createCalendarEvent).mock.calls[0][0]).toMatchObject({
      title: 'Atividade externa',
      category: 'important_date',
      audienceScope: 'classrooms',
      classroomIds: ['classroom-1'],
    })
    expect(myClassroomsService.listMyClassrooms).toHaveBeenCalled()
    expect(classroomsService.listClassrooms).not.toHaveBeenCalled()
  })
})
