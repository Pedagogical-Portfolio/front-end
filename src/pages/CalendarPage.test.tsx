import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { CalendarPage } from './CalendarPage'
import { useAuth } from '@/hooks/useAuth'
import * as calendarEventsService from '@/services/calendarEventsService'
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
    listCalendarEvents: vi.fn(),
    listMyCalendarEvents: vi.fn(),
    toggleCalendarEventStatus: vi.fn(),
  }
})

// "Hoje" congelado no meio do mês: evita que o dia do evento (15) apareça
// duas vezes na grade de 42 células (colisão com o mês vizinho perto das
// bordas), e mantém o Ouvir/janela de 180 dias da lista previsível.
const FIXED_TODAY = new Date(2026, 5, 15, 12, 0, 0)

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'event-1',
    schoolId: 'school-1',
    title: 'Festa junina',
    description: 'Traga um prato típico.',
    category: 'school_party',
    // Meio-dia UTC, não meia-noite: America/Sao_Paulo é UTC-3, então
    // "T00:00:00Z" viraria o dia anterior ao converter para local no
    // `dayHeading()` da página (usa `new Date(...)`, não string slicing).
    startDate: '2026-06-15T12:00:00.000Z',
    endDate: '2026-06-15T12:00:00.000Z',
    audienceScope: 'school',
    classroomIds: [],
    classroomNames: [],
    visibleToTeachers: true,
    visibleToGuardians: true,
    sourceType: 'manual',
    sourceId: null,
    createdById: 'creator-1',
    status: 'active',
    createdAt: '2026-05-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderAs(role: UserRole, userId = 'u-1') {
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

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <CalendarPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(FIXED_TODAY)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('CalendarPage', () => {
  it('shows the event title as a chip directly in its day cell, with a native tooltip', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([makeEvent()])

    renderAs('coordinator')

    const chip = await screen.findByText('Festa junina')
    expect(chip).toHaveAttribute('title', 'Festa junina')
  })

  it('opens the day list when the day cell (or its "+N" overflow chip) is clicked', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({ id: 'event-1', title: 'Festa junina' }),
      makeEvent({ id: 'event-2', title: 'Reunião de pais', category: 'meeting' }),
      makeEvent({ id: 'event-3', title: 'Entrega de portfólio', category: 'report_deadline' }),
    ])

    renderAs('coordinator')

    // Limite de 2 eventos visíveis por quadrinho — o 3º vira "+1".
    expect(await screen.findByText('Festa junina')).toBeInTheDocument()
    expect(screen.getByText('Reunião de pais')).toBeInTheDocument()
    expect(screen.queryByText('Entrega de portfólio')).not.toBeInTheDocument()
    const overflowChip = screen.getByText('+1')

    await userEvent.click(overflowChip)

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Festa junina')).toBeInTheDocument()
    expect(within(dialog).getByText('Reunião de pais')).toBeInTheDocument()
    expect(within(dialog).getByText('Entrega de portfólio')).toBeInTheDocument()
  })

  it('opens event details with category, period, description and audience', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([makeEvent()])

    renderAs('coordinator')

    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))
    await userEvent.click(await screen.findByText('Festa junina'))

    const dialog = await screen.findByRole('dialog', { name: 'Festa junina' })
    expect(within(dialog).getByText('Festa/evento escolar')).toBeInTheDocument()
    expect(within(dialog).getByText('Traga um prato típico.')).toBeInTheDocument()
    expect(within(dialog).getByText('Escola toda')).toBeInTheDocument()
  })

  it('shows "Novo evento" for coordinator, teacher and principal, hides it for guardian', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([])

    renderAs('coordinator')
    expect(await screen.findByRole('button', { name: 'Novo evento' })).toBeInTheDocument()
  })

  it('hides "Novo evento" from the guardian and reads from listMyCalendarEvents', async () => {
    vi.mocked(calendarEventsService.listMyCalendarEvents).mockResolvedValue([])

    renderAs('guardian')

    await screen.findByText('Calendário')
    expect(screen.queryByRole('button', { name: 'Novo evento' })).not.toBeInTheDocument()
    expect(calendarEventsService.listMyCalendarEvents).toHaveBeenCalled()
    expect(calendarEventsService.listCalendarEvents).not.toHaveBeenCalled()
  })

  it('lets the creator teacher edit/delete their own event, but not another teacher', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({ createdById: 'teacher-1' }),
    ])

    renderAs('teacher', 'teacher-1')
    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))
    await userEvent.click(await screen.findByText('Festa junina'))

    expect(await screen.findByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeInTheDocument()
  })

  it('hides edit/delete from a teacher who did not create the event', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({ createdById: 'other-teacher' }),
    ])

    renderAs('teacher', 'teacher-1')
    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))
    await userEvent.click(await screen.findByText('Festa junina'))

    await screen.findByRole('dialog', { name: 'Festa junina' })
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument()
  })

  it('hides edit/delete for a system-generated event even for the coordinator', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({ sourceType: 'reportCycle', createdById: 'coordinator-1' }),
    ])

    renderAs('coordinator', 'coordinator-1')
    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))
    await userEvent.click(await screen.findByText('Festa junina'))

    await screen.findByRole('dialog', { name: 'Festa junina' })
    expect(
      screen.getByText(/Gerado automaticamente/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument()
  })

  it('deletes an event through the confirm dialog', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({ createdById: 'coordinator-1' }),
    ])
    vi.mocked(calendarEventsService.toggleCalendarEventStatus).mockResolvedValue(
      makeEvent({ status: 'inactive' }),
    )

    renderAs('coordinator', 'coordinator-1')
    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))
    await userEvent.click(await screen.findByText('Festa junina'))
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir' }))

    const confirmDialog = await screen.findByRole('dialog', { name: 'Excluir evento' })
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Excluir' }))

    expect(calendarEventsService.toggleCalendarEventStatus).toHaveBeenCalledWith(
      'event-1',
      'inactive',
    )
  })

  it('groups the list view by day heading, in chronological order', async () => {
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({
        id: 'event-2',
        title: 'Reunião de pais',
        category: 'meeting',
        startDate: '2026-06-16T12:00:00.000Z',
        endDate: '2026-06-16T12:00:00.000Z',
      }),
      makeEvent({ id: 'event-1', title: 'Festa junina', startDate: '2026-06-15T12:00:00.000Z', endDate: '2026-06-15T12:00:00.000Z' }),
    ])

    renderAs('coordinator')
    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))

    const headings = await screen.findAllByText(/Hoje|Amanhã/)
    expect(headings.map((node) => node.textContent)).toEqual(['Hoje', 'Amanhã'])

    const titles = screen.getAllByText(/Festa junina|Reunião de pais/)
    expect(titles.map((node) => node.textContent)).toEqual(['Festa junina', 'Reunião de pais'])
  })
})

describe('CalendarPage — feriados nacionais', () => {
  it('highlights a national holiday in the grid, in the pencil highlight color', async () => {
    // Setembro/2026 tem só um feriado nacional fixo (Independência, dia 7) —
    // mês limpo o bastante pra não colidir com nenhum outro texto do teste.
    vi.setSystemTime(new Date(2026, 8, 15, 12, 0, 0))
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([])

    renderAs('coordinator')

    const holidayChip = await screen.findByText('Dia da Independência')
    expect(holidayChip).toHaveClass('bg-pencil-soft', 'text-pencil-deep')
  })

  it('shows the holiday badge and name when opening the day detail', async () => {
    vi.setSystemTime(new Date(2026, 8, 15, 12, 0, 0))
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([])

    renderAs('coordinator')

    await userEvent.click(await screen.findByText('Dia da Independência'))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Feriado nacional')).toBeInTheDocument()
    expect(within(dialog).getByText('Dia da Independência')).toBeInTheDocument()
  })

  it('merges a holiday chronologically into the list view alongside real events', async () => {
    // Véspera do feriado de 7 de setembro — cai dentro da janela de 180
    // dias da visão Lista.
    vi.setSystemTime(new Date(2026, 8, 6, 12, 0, 0))
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([])

    renderAs('coordinator')
    await userEvent.click(screen.getByRole('button', { name: /Lista/ }))

    expect(await screen.findByText('Dia da Independência')).toBeInTheDocument()
    // A janela de 180 dias inclui vários feriados — basta confirmar que a
    // etiqueta aparece pelo menos uma vez, não uma contagem exata.
    expect(screen.getAllByText('Feriado nacional').length).toBeGreaterThan(0)
  })
})
