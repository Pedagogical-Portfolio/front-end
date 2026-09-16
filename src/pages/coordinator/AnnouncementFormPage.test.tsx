import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AnnouncementFormPage } from './AnnouncementFormPage'
import { useAuth } from '@/hooks/useAuth'
import * as announcementsService from '@/services/announcementsService'
import * as classroomsService from '@/services/classroomsService'
import * as calendarEventsService from '@/services/calendarEventsService'
import type { Announcement } from '@/services/announcementsService'
import type { CalendarEvent } from '@/services/calendarEventsService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

vi.mock('@/hooks/useAuth')
vi.mock('@/services/announcementsService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/calendarEventsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/calendarEventsService')>()
  return { ...actual, createCalendarEvent: vi.fn() }
})

function makeAnnouncement(): Announcement {
  return {
    id: 'a-1',
    title: 'Reunião de pais',
    body: 'Será na sexta.',
    authorId: 'u-1',
    requiresConfirmation: false,
    classroomId: null,
    schoolId: 'school-1',
    status: 'active',
    createdAt: '2026-02-01T00:00:00.000Z',
    confirmationProgress: null,
  }
}

function renderPage() {
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: {
      userId: 'u-1',
      role: 'coordinator',
      schoolId: 'school-1',
      mustChangePassword: false,
    },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [
      {
        id: 'c-1',
        name: 'Maternal II',
        academicYearId: 'ay-1',
        schoolId: 'school-1',
        dailyLogEnabled: false,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AnnouncementFormPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(announcementsService.previewAnnouncementAudience).mockResolvedValue({
    guardianCount: 0,
  })
})

describe('AnnouncementFormPage', () => {
  it('lists the school-wide option plus each active classroom as a destination', async () => {
    renderPage()

    const select = await screen.findByLabelText('Destinatário')
    expect(select).toHaveTextContent('Escola toda')
  })

  it('requires a title and a message before publishing', async () => {
    renderPage()
    await screen.findByLabelText('Destinatário')

    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))

    expect(await screen.findByText('Informe o título')).toBeInTheDocument()
    expect(screen.getByText('Escreva o comunicado')).toBeInTheDocument()
    expect(announcementsService.createAnnouncement).not.toHaveBeenCalled()
  })

  it('publishes and navigates back to the announcements list', async () => {
    vi.mocked(announcementsService.createAnnouncement).mockResolvedValue(makeAnnouncement())

    renderPage()
    await screen.findByLabelText('Destinatário')

    await userEvent.type(screen.getByLabelText('Título'), 'Reunião de pais')
    await userEvent.type(screen.getByLabelText('Mensagem'), 'Será na sexta.')
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))

    await waitFor(() => {
      expect(announcementsService.createAnnouncement).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Reunião de pais',
          body: 'Será na sexta.',
          classroomId: undefined,
        }),
      )
      expect(navigateMock).toHaveBeenCalledWith('/announcements')
    })
    expect(calendarEventsService.createCalendarEvent).not.toHaveBeenCalled()
  })

  it('also creates a school-wide calendar event when the coordinator opts in', async () => {
    vi.mocked(announcementsService.createAnnouncement).mockResolvedValue(makeAnnouncement())
    vi.mocked(calendarEventsService.createCalendarEvent).mockResolvedValue(
      {} as CalendarEvent,
    )

    renderPage()
    await screen.findByLabelText('Destinatário')

    await userEvent.type(screen.getByLabelText('Título'), 'Passeio pedagógico')
    await userEvent.type(screen.getByLabelText('Mensagem'), 'Saída às 8h.')
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Este comunicado é sobre uma data específica/ }),
    )
    await userEvent.selectOptions(screen.getByLabelText('Categoria do evento'), 'school_party')
    await userEvent.type(screen.getByLabelText('Início'), '2026-09-10')
    await userEvent.type(screen.getByLabelText('Fim'), '2026-09-10')
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))

    await waitFor(() => {
      expect(calendarEventsService.createCalendarEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Passeio pedagógico',
          description: 'Saída às 8h.',
          category: 'school_party',
          startDate: '2026-09-10',
          endDate: '2026-09-10',
          audienceScope: 'school',
          visibleToTeachers: true,
          visibleToGuardians: true,
        }),
      )
    })
  })

  it('shows how many guardians will be notified before publishing', async () => {
    vi.mocked(announcementsService.previewAnnouncementAudience).mockResolvedValue({
      guardianCount: 12,
    })

    renderPage()
    await screen.findByLabelText('Destinatário')

    expect(await screen.findByText(/Isso vai notificar/)).toBeInTheDocument()
    expect(screen.getByText('12 responsável(is)')).toBeInTheDocument()
  })

  it('warns when no guardian would be notified', async () => {
    vi.mocked(announcementsService.previewAnnouncementAudience).mockResolvedValue({
      guardianCount: 0,
    })

    renderPage()
    await screen.findByLabelText('Destinatário')

    expect(
      await screen.findByText(/Nenhum responsável será notificado/),
    ).toBeInTheDocument()
  })

  it('requires event dates once the calendar checkbox is checked', async () => {
    renderPage()
    await screen.findByLabelText('Destinatário')

    await userEvent.type(screen.getByLabelText('Título'), 'Passeio pedagógico')
    await userEvent.type(screen.getByLabelText('Mensagem'), 'Saída às 8h.')
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Este comunicado é sobre uma data específica/ }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))

    expect(await screen.findByText('Informe a data do evento')).toBeInTheDocument()
    expect(announcementsService.createAnnouncement).not.toHaveBeenCalled()
  })
})
