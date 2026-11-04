import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { MyProfilePage } from './MyProfilePage'
import { useAuth } from '@/hooks/useAuth'
import * as authService from '@/services/authService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/authService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/authService')>()),
  updateOwnProfile: vi.fn(),
  fetchCurrentUser: vi.fn(),
}))

const refreshSession = vi.fn()

function renderAs(role: 'coordinator' | 'teacher', { profileFails = false } = {}) {
  const serverProfile = {
    userId: 'u-1',
    role,
    schoolId: 'school-1',
    mustChangePassword: false,
    name: 'Ana Souza',
    email: 'ana@escola.dev',
    phone: '(11) 98765-4321',
  }
  if (profileFails) {
    vi.mocked(authService.fetchCurrentUser).mockRejectedValue(new Error('offline'))
  } else {
    vi.mocked(authService.fetchCurrentUser).mockResolvedValue(serverProfile)
  }
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    // Sessão do login, antiga: sem e-mail nem telefone. A página precisa mostrar os do servidor.
    user: { userId: 'u-1', role, schoolId: 'school-1', mustChangePassword: false, name: 'Ana' },
    login: vi.fn(),
    refreshSession,
    logout: vi.fn(),
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <MyProfilePage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MyProfilePage', () => {
  it('shows the load failure instead of an empty form', async () => {
    renderAs('teacher', { profileFails: true })

    expect(await screen.findByText('Não foi possível carregar seus dados')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar dados' })).not.toBeInTheDocument()
  })

  it('saves the own name and phone and refreshes the signed-in user', async () => {
    vi.mocked(authService.updateOwnProfile).mockResolvedValue({
      userId: 'u-1',
      role: 'coordinator',
      schoolId: 'school-1',
      mustChangePassword: false,
    })
    renderAs('coordinator')

    const nameInput = await screen.findByLabelText('Nome')
    expect(screen.getByRole('button', { name: 'Salvar dados' })).toBeDisabled()
    await userEvent.clear(nameInput)
    await userEvent.type(nameInput, 'Ana Souza Lima')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar dados' }))

    expect(authService.updateOwnProfile).toHaveBeenCalledWith({
      name: 'Ana Souza Lima',
      phone: '(11) 98765-4321',
    })
    expect(refreshSession).toHaveBeenCalled()
    expect(await screen.findByText('Seus dados foram atualizados.')).toBeInTheDocument()
  })

  it('shows the current e-mail from the server, read-only, saying who can change it', async () => {
    renderAs('coordinator')

    const email = await screen.findByLabelText('E-mail')
    expect(email).toBeDisabled()
    expect(email).toHaveValue('ana@escola.dev')
    expect(screen.getByLabelText('Telefone')).toHaveValue('(11) 98765-4321')
    expect(screen.getByText(/fale com o Suporte/)).toBeInTheDocument()
  })

  it('points a teacher to the school coordination for an e-mail change', async () => {
    renderAs('teacher')

    expect(await screen.findByText(/fale com a coordenação da escola/)).toBeInTheDocument()
    expect(screen.getByText('Professor')).toBeInTheDocument()
  })
})
