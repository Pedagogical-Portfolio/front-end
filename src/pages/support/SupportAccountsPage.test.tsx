import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { SupportAccountsPage } from './SupportAccountsPage'
import { useAuth } from '@/hooks/useAuth'
import * as supportService from '@/services/supportService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/supportService')

function account(id: string, name: string) {
  return {
    id,
    name,
    email: `${id}@plataforma.dev`,
    phone: '(11) 98765-4321',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'me', role: 'support', schoolId: null, mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  vi.mocked(supportService.listSupportAccounts).mockResolvedValue({
    data: [account('me', 'Eu Mesmo'), account('other', 'Outra Pessoa')],
    meta: { page: 1, pageSize: 20, total: 2 },
  })
})

describe('SupportAccountsPage', () => {
  it('deactivates another support account after confirming, but never offers it for your own', async () => {
    vi.mocked(supportService.toggleSupportAccountStatus).mockResolvedValue({
      ...account('other', 'Outra Pessoa'),
      status: 'inactive',
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <SupportAccountsPage />
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await screen.findByText('Outra Pessoa')
    const deactivateButtons = screen.getAllByRole('button', { name: 'Inativar' })
    expect(deactivateButtons).toHaveLength(1)

    await userEvent.click(deactivateButtons[0])
    await userEvent.click(screen.getAllByRole('button', { name: 'Inativar' }).at(-1)!)

    expect(supportService.toggleSupportAccountStatus).toHaveBeenCalledWith('other', 'inactive')
    expect(await screen.findByText('Conta inativada.')).toBeInTheDocument()
  })
})
