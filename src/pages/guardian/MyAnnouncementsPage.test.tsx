import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { MyAnnouncementsPage } from './MyAnnouncementsPage'
import * as myAnnouncementsService from '@/services/myAnnouncementsService'
import type { Announcement } from '@/services/announcementsService'

vi.mock('@/services/myAnnouncementsService')

function makeAnnouncement(overrides: Partial<Announcement> = {}): Announcement {
  return {
    id: 'a-1',
    title: 'Reunião de pais',
    body: 'Sexta às 18h.',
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
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MyAnnouncementsPage />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MyAnnouncementsPage', () => {
  it('confirms reading and hides the confirm button afterwards', async () => {
    vi.mocked(myAnnouncementsService.listMyAnnouncements).mockResolvedValue({
      data: [makeAnnouncement()],
      meta: { page: 1, pageSize: 50, total: 1 },
    })
    vi.mocked(myAnnouncementsService.confirmReadReceipt).mockResolvedValue()

    renderPage()

    const confirmButton = await screen.findByRole('button', { name: 'Confirmar leitura' })
    await userEvent.click(confirmButton)

    await waitFor(() => {
      expect(myAnnouncementsService.confirmReadReceipt).toHaveBeenCalledWith('a-1')
      expect(screen.queryByRole('button', { name: 'Confirmar leitura' })).not.toBeInTheDocument()
    })
    expect(screen.getByText('Confirmado')).toBeInTheDocument()
  })
})
