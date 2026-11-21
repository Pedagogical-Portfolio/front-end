import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { SupportUsersPage } from './SupportUsersPage'
import { useAuth } from '@/hooks/useAuth'
import * as supportService from '@/services/supportService'
import type { SupportUser } from '@/services/supportService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/supportService')

function person(
  overrides: Partial<SupportUser> & Pick<SupportUser, 'id' | 'name' | 'role'>,
): SupportUser {
  return {
    email: `${overrides.id}@escola.dev`,
    phone: null,
    status: 'active',
    mustChangePassword: false,
    schoolId: 'school-1',
    schoolName: 'Escola Piloto',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <SupportUsersPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: {
      userId: 'me',
      role: 'support',
      schoolId: null,
      mustChangePassword: false,
    },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  vi.mocked(supportService.listSupportUsers).mockResolvedValue({
    data: [
      person({
        id: 'me',
        name: 'Eu Mesmo',
        role: 'support',
        schoolId: null,
        schoolName: null,
      }),
      person({
        id: 'other-support',
        name: 'Outro Suporte',
        role: 'support',
        schoolId: null,
        schoolName: null,
      }),
      person({ id: 'teacher', name: 'Carla Souza', role: 'teacher' }),
      person({
        id: 'guardian',
        name: 'Pai da Ana',
        role: 'guardian',
        schoolId: null,
        schoolName: null,
      }),
    ],
    meta: { page: 1, pageSize: 20, total: 4 },
  })
})

describe('SupportUsersPage', () => {
  it('lists users of every profile with their school', async () => {
    renderPage()

    expect(await screen.findByText('Carla Souza')).toBeInTheDocument()
    expect(screen.getByText('Pai da Ana')).toBeInTheDocument()
    // As opções do filtro de perfil repetem os nomes: a conferência é só na tabela.
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Professor')).toBeInTheDocument()
    expect(table.getByText('Responsável')).toBeInTheDocument()
    expect(table.getByText('Escola Piloto')).toBeInTheDocument()
  })

  it('offers the reset only for accounts that are not Support', async () => {
    renderPage()
    await screen.findByText('Carla Souza')

    expect(screen.getAllByRole('button', { name: 'Redefinir senha' })).toHaveLength(2)
  })

  it('asks for confirmation before resetting and shows the temporary password once', async () => {
    vi.mocked(supportService.resetSupportUserPassword).mockResolvedValue({
      id: 'teacher',
      email: 'teacher@escola.dev',
      temporaryPassword: 'Car321',
    })
    renderPage()
    await screen.findByText('Carla Souza')

    const row = screen.getByText('Carla Souza').closest('tr') as HTMLElement
    await userEvent.click(within(row).getByRole('button', { name: 'Redefinir senha' }))

    expect(supportService.resetSupportUserPassword).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Redefinir senha' }))

    expect(await screen.findByText('Car321')).toBeInTheDocument()
    expect(supportService.resetSupportUserPassword).toHaveBeenCalledWith('teacher')
  })

  it('sends the profile filter to the API', async () => {
    renderPage()
    await screen.findByText('Carla Souza')

    await userEvent.selectOptions(screen.getByLabelText('Filtrar por perfil de acesso'), 'guardian')

    await vi.waitFor(() => {
      expect(supportService.listSupportUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ role: 'guardian' }),
      )
    })
  })
})
