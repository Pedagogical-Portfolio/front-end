import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NotificationBell } from './NotificationBell'
import { useAuth } from '@/hooks/useAuth'
import * as notificationsService from '@/services/notificationsService'
import type { AuthenticatedUser } from '@/services/authService'
import type { Notification } from '@/services/notificationsService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})
vi.mock('@/hooks/useAuth')
vi.mock('@/services/notificationsService')

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'notif-1',
    schoolId: 'school-1',
    userId: 'u-1',
    type: 'report_cycle_created',
    title: 'Novo ciclo de relatório',
    body: '"1º Bimestre" — prazo até 01/12/2026.',
    entityType: 'ReportCycle',
    entityId: 'cycle-1',
    readAt: null,
    createdAt: '2026-08-31T10:00:00.000Z',
    ...overrides,
  }
}

function renderBell(role: AuthenticatedUser['role']) {
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'u-1', role, schoolId: 'school-1', mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('NotificationBell', () => {
  it('renders nothing for a role with no access to /notifications', () => {
    const { container } = renderBell('guardian')
    expect(container).toBeEmptyDOMElement()
  })

  it('shows an unread marker when there are unread notifications', async () => {
    vi.mocked(notificationsService.fetchUnreadNotificationCount).mockResolvedValue(2)
    renderBell('teacher')

    expect(await screen.findByLabelText('Notificações, 2 não lida(s)')).toBeInTheDocument()
  })

  it('opens the list, marks a notification read and navigates to it', async () => {
    vi.mocked(notificationsService.fetchUnreadNotificationCount).mockResolvedValue(1)
    vi.mocked(notificationsService.listMyNotifications).mockResolvedValue({
      data: [makeNotification()],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(notificationsService.markNotificationRead).mockResolvedValue(
      makeNotification({ readAt: '2026-08-31T11:00:00.000Z' }),
    )

    renderBell('principal')

    const toggle = await screen.findByLabelText('Notificações, 1 não lida(s)')
    await userEvent.click(toggle)

    const item = await screen.findByText('Novo ciclo de relatório')
    await userEvent.click(item)

    expect(vi.mocked(notificationsService.markNotificationRead).mock.calls[0][0]).toBe('notif-1')
    expect(navigateMock).toHaveBeenCalledWith('/report-cycles/cycle-1')
  })

  it('positions the panel from the bell\'s own rect, clamped inside the window', async () => {
    vi.mocked(notificationsService.fetchUnreadNotificationCount).mockResolvedValue(0)
    vi.mocked(notificationsService.listMyNotifications).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })

    renderBell('coordinator')

    const toggle = await screen.findByLabelText('Notificações')
    // Sino perto da borda esquerda da janela (caso da Sidebar, 224px de
    // largura) — o painel de 320px não pode "crescer pra esquerda" a partir
    // daqui sem sair da tela.
    vi.spyOn(toggle, 'getBoundingClientRect').mockReturnValue({
      top: 20,
      bottom: 56,
      left: 190,
      right: 226,
      width: 36,
      height: 36,
      x: 190,
      y: 20,
      toJSON: () => ({}),
    })

    await userEvent.click(toggle)

    const panel = (await screen.findByText('Nenhuma notificação ainda.')).closest(
      'div[style]',
    ) as HTMLElement
    expect(panel).not.toBeNull()
    expect(panel.style.top).toBe('64px')
    // Nunca menos que a margem mínima da borda esquerda da janela, mesmo
    // com o sino a só 190px dela.
    expect(Number.parseFloat(panel.style.left)).toBeGreaterThanOrEqual(16)
  })

  it('sends the teacher to "Meus relatórios" instead of the cycle detail page', async () => {
    vi.mocked(notificationsService.fetchUnreadNotificationCount).mockResolvedValue(1)
    vi.mocked(notificationsService.listMyNotifications).mockResolvedValue({
      data: [makeNotification({ readAt: '2026-08-31T09:00:00.000Z' })],
      meta: { page: 1, pageSize: 20, total: 1 },
    })

    renderBell('teacher')

    const toggle = await screen.findByLabelText('Notificações, 1 não lida(s)')
    await userEvent.click(toggle)

    const item = await screen.findByText('Novo ciclo de relatório')
    await userEvent.click(item)

    // Já lida: não deve tentar marcar de novo.
    expect(notificationsService.markNotificationRead).not.toHaveBeenCalled()
    expect(navigateMock).toHaveBeenCalledWith('/meus-relatorios')
  })
})
