import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AnnouncementsPage } from './AnnouncementsPage'
import * as announcementsService from '@/services/announcementsService'
import * as classroomsService from '@/services/classroomsService'
import type { Announcement } from '@/services/announcementsService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

vi.mock('@/services/announcementsService')
vi.mock('@/services/classroomsService')

function makeAnnouncement(overrides: Partial<Announcement> = {}): Announcement {
  return {
    id: 'a-1',
    title: 'Reunião de pais',
    body: 'Será na sexta.',
    authorId: 'u-1',
    requiresConfirmation: true,
    classroomId: null,
    schoolId: 'school-1',
    status: 'active',
    createdAt: '2026-02-01T00:00:00.000Z',
    confirmationProgress: null,
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AnnouncementsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
})

describe('AnnouncementsPage', () => {
  it('lists announcements with scope and confirmation badges', async () => {
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [makeAnnouncement()],
      meta: { page: 1, pageSize: 20, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Reunião de pais')).toBeInTheDocument()
    expect(screen.getByText('Escola toda')).toBeInTheDocument()
    expect(screen.getByText('Exige confirmação')).toBeInTheDocument()
  })

  it('opens the read-receipt panel for a confirmation announcement', async () => {
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [makeAnnouncement()],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(announcementsService.getReadReceiptPanel).mockResolvedValue({
      confirmedGuardianIds: ['g-1', 'g-2'],
      pendingGuardianIds: ['g-3'],
      confirmed: [
        { guardianId: 'g-1', name: 'Responsável 1', email: 'r1@example.com' },
        { guardianId: 'g-2', name: 'Responsável 2', email: 'r2@example.com' },
      ],
      pending: [{ guardianId: 'g-3', name: 'Responsável 3', email: 'r3@example.com' }],
    })

    renderPage()
    await screen.findByText('Reunião de pais')

    await userEvent.click(screen.getByRole('button', { name: 'Confirmações' }))

    expect(await screen.findByText('Confirmações de leitura')).toBeInTheDocument()
    expect(await screen.findByText('2 de 3')).toBeInTheDocument()
  })

  it('navigates to /comunicados/novo instead of opening a modal', async () => {
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })

    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Novo comunicado' }))

    expect(navigateMock).toHaveBeenCalledWith('/comunicados/novo')
  })
})
