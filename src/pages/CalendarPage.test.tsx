import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { CalendarPage } from './CalendarPage'
import { useAuth } from '@/hooks/useAuth'
import * as calendarEventsService from '@/services/calendarEventsService'
import * as schoolCalendarService from '@/services/schoolCalendarService'
import type { CalendarEvent } from '@/services/calendarEventsService'
import type { AuthenticatedUser, UserRole } from '@/services/authService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/schoolCalendarService')
vi.mock('@/services/calendarEventsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/calendarEventsService')>()
  return {
    ...actual,
    listCalendarEvents: vi.fn(),
    listMyCalendarEvents: vi.fn(),
    toggleCalendarEventStatus: vi.fn(),
  }
})

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'event-1',
    schoolId: 'school-1',
    title: 'Recesso',
    description: null,
    category: 'recess',
    startDate: '2026-06-15',
    endDate: '2026-06-15',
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

function mockAuth(role: UserRole, userId = 'coordinator-1') {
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

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/calendario']}>
          <Routes>
            <Route path="/calendario" element={<CalendarPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([])
})

describe('CalendarPage — lista', () => {
  // Bug real (print do usuário): "SEGUNDA-FEIRA, 07 DE SETEMBRO" no
  // cabeçalho de um evento de 08/09 — o startDate era lido como UTC.
  it('groups an event under its own day, never the day before', async () => {
    mockAuth('coordinator')
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({
        title: 'Início da 3ª Etapa',
        startDate: '2099-09-08T00:00:00.000Z',
        endDate: '2099-09-08T00:00:00.000Z',
      }),
    ])

    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Lista' }))

    expect(await screen.findByText('Início da 3ª Etapa')).toBeInTheDocument()
    expect(screen.getByText(/08 de setembro/i)).toBeInTheDocument()
    expect(screen.queryByText(/07 de setembro/i)).not.toBeInTheDocument()
  })
})

describe('CalendarPage — feriados como eventos da escola', () => {
  // Item 1 do pedido: feriado precisa abrir, editar e excluir pela própria
  // tela — antes eram calculados no navegador e não abriam nada.
  it('opens a holiday from the list with Editar and Excluir', async () => {
    mockAuth('coordinator')
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({
        id: 'holiday-1',
        title: 'Dia de Finados',
        category: 'national_holiday',
        startDate: '2099-11-02T00:00:00.000Z',
        endDate: '2099-11-02T00:00:00.000Z',
      }),
    ])

    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Lista' }))
    await userEvent.click(await screen.findByText('Dia de Finados'))

    expect(await screen.findByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeInTheDocument()
  })

  // Item 1 do pedido: o botão não grava mais nada direto — abre a tela de
  // revisão já na aba "Feriados padrão".
  it('opens the review screen on the standard holidays tab instead of saving right away', async () => {
    mockAuth('coordinator')
    const year = new Date().getFullYear()
    vi.mocked(schoolCalendarService.previewNationalHolidays).mockResolvedValue({
      year,
      availableYears: [year],
      events: [
        {
          startDate: `${year}-11-02`,
          endDate: `${year}-11-02`,
          category: 'national_holiday',
          categoryLabel: 'Feriado nacional',
          description: 'Finados',
          optional: false,
        },
      ],
      alreadyRegistered: [],
      rowErrors: [],
    })

    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Feriados nacionais' }))

    expect(await screen.findByRole('tab', { name: 'Feriados padrão' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(await screen.findByRole('checkbox', { name: /Finados/ })).toBeChecked()
    expect(schoolCalendarService.previewNationalHolidays).toHaveBeenCalledWith(year)
    expect(schoolCalendarService.confirmSchoolCalendarImport).not.toHaveBeenCalled()
  })

  it('opens the same review screen on the spreadsheet tab from "Importar feriados e recessos"', async () => {
    mockAuth('coordinator')

    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Importar feriados e recessos' }))

    expect(await screen.findByRole('tab', { name: 'Importar planilha' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('shows neither the national holidays button nor a "Mostrar inativos" toggle to a teacher', async () => {
    mockAuth('teacher', 'teacher-1')

    renderPage()

    expect(screen.queryByRole('button', { name: 'Feriados nacionais' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mostrar inativos' })).not.toBeInTheDocument()
  })
})

describe('CalendarPage — cores por tipo, legenda e tooltip', () => {
  it('shows a legend with every event type', async () => {
    mockAuth('teacher', 'teacher-1')

    renderPage()

    const legend = await screen.findByRole('region', { name: 'Legenda das cores do calendário' })
    for (const label of ['Feriado nacional', 'Feriado municipal', 'Recesso', 'Férias escolares', 'Sábado letivo']) {
      expect(within(legend).getByText(label)).toBeInTheDocument()
    }
  })

  it('gives each type its own chip color, so a holiday never looks like a school break', async () => {
    mockAuth('coordinator')

    renderPage()

    const legend = await screen.findByRole('region', { name: 'Legenda das cores do calendário' })
    // O quadradinho de cor + ícone fica ao lado do texto de cada item.
    const holidaySwatch = within(legend).getByText('Feriado nacional').previousElementSibling
    const breakSwatch = within(legend).getByText('Férias escolares').previousElementSibling
    expect(holidaySwatch?.className).not.toEqual(breakSwatch?.className)
    expect(holidaySwatch?.querySelector('svg')).not.toBeNull()
  })

  // Pedido: o ícone do tipo aparece no próprio registro do calendário, não
  // só na legenda.
  it('shows the type icon inside each event chip of the grid, next to the color', async () => {
    mockAuth('coordinator')
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-15`
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({
        id: 'e-1',
        title: 'Finados',
        category: 'national_holiday',
        startDate: `${iso}T00:00:00.000Z`,
        endDate: `${iso}T00:00:00.000Z`,
      }),
    ])

    renderPage()

    const chip = (await screen.findByText('Finados')).parentElement
    expect(chip).toHaveAttribute('title', 'Finados — Feriado nacional')
    expect(chip?.querySelector('svg')).not.toBeNull()
  })

  // Item 3 do pedido: passar o mouse no dia mostra nome e tipo de tudo que
  // tem nele, mesmo quando o chip corta o texto.
  it('puts the full name and type of every event of the day in the day tooltip', async () => {
    mockAuth('coordinator')
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-15`
    vi.mocked(calendarEventsService.listCalendarEvents).mockResolvedValue([
      makeEvent({
        id: 'e-1',
        title: 'Férias de meio de ano com um nome bem comprido',
        category: 'school_break',
        startDate: `${iso}T00:00:00.000Z`,
        endDate: `${iso}T00:00:00.000Z`,
      }),
      makeEvent({
        id: 'e-2',
        title: 'Finados',
        category: 'national_holiday',
        startDate: `${iso}T00:00:00.000Z`,
        endDate: `${iso}T00:00:00.000Z`,
      }),
    ])

    renderPage()
    await screen.findAllByText('Finados')

    expect(
      screen.getByTitle(
        // O normalizador do Testing Library troca a quebra de linha por espaço.
        'Férias de meio de ano com um nome bem comprido — Férias escolares Finados — Feriado nacional',
      ),
    ).toBeInTheDocument()
  })
})
