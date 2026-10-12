import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AnnouncementDetailModal } from './AnnouncementDetailModal'
import * as announcementsService from '@/services/announcementsService'

vi.mock('@/services/announcementsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/announcementsService')>()),
  withdrawAnnouncement: vi.fn(),
}))

const ANNOUNCEMENT = {
  id: 'a-1',
  title: 'Reunião de pais',
  body: 'A reunião será na sexta.\nTragam a agenda assinada.',
  authorId: 'u-1',
  requiresConfirmation: false,
  classroomId: null,
  schoolId: 'school-1',
  status: 'active',
  createdAt: '2026-10-01T12:00:00.000Z',
  confirmationProgress: null,
}

function renderModal(canWithdraw: boolean, onClose = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AnnouncementDetailModal
          announcement={ANNOUNCEMENT}
          audienceLabel="Escola toda"
          canWithdraw={canWithdraw}
          onClose={onClose}
        />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return { onClose }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AnnouncementDetailModal', () => {
  it('shows the whole message, not just the first line of the list', () => {
    renderModal(false)

    expect(screen.getByText(/Tragam a agenda assinada/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retirar comunicado' })).not.toBeInTheDocument()
  })

  it('withdraws the announcement after confirming', async () => {
    vi.mocked(announcementsService.withdrawAnnouncement).mockResolvedValue({
      ...ANNOUNCEMENT,
      status: 'inactive',
    })
    const { onClose } = renderModal(true)

    await userEvent.click(screen.getByRole('button', { name: 'Retirar comunicado' }))
    expect(screen.getByText(/Não dá para desfazer/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retirar' }))

    expect(announcementsService.withdrawAnnouncement).toHaveBeenCalledWith('a-1')
    expect(await screen.findByText('Comunicado retirado.')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
  })
})
