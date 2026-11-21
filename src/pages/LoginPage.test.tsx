import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { LoginPage } from './LoginPage'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/services/apiClient'
import { FontScaleProvider } from '@/contexts/FontScaleContext'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

vi.mock('@/hooks/useAuth')

const loginMock = vi.fn()

function renderLogin() {
  vi.mocked(useAuth).mockReturnValue({
    status: 'unauthenticated',
    user: null,
    login: loginMock,
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  return render(
    <FontScaleProvider>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </FontScaleProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('LoginPage', () => {
  it('shows validation errors when submitting empty', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Informe o e-mail')).toBeInTheDocument()
    expect(screen.getByText('Informe a senha')).toBeInTheDocument()
    expect(loginMock).not.toHaveBeenCalled()
  })

  it('surfaces the API error message on failed login', async () => {
    loginMock.mockRejectedValue(new ApiError(401, { code: 'UNAUTHORIZED', message: 'Credenciais inválidas' }))
    renderLogin()

    await userEvent.type(screen.getByLabelText('E-mail'), 'coordenador@escola.dev')
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-errada')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Credenciais inválidas')).toBeInTheDocument()
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('shows the lockout message with the remaining time', async () => {
    const message =
      'Muitas tentativas incorretas. Por segurança, o acesso está bloqueado. Tente de novo em 15 minutos.'
    loginMock.mockRejectedValue(new ApiError(429, { code: 'LOGIN_LOCKED', message }))
    renderLogin()

    await userEvent.type(screen.getByLabelText('E-mail'), 'professor@escola.dev')
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-errada')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('navigates home after a successful login', async () => {
    loginMock.mockResolvedValue(undefined)
    renderLogin()

    await userEvent.type(screen.getByLabelText('E-mail'), 'coordenador@escola.dev')
    await userEvent.type(screen.getByLabelText('Senha'), 'coordinator123')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('coordenador@escola.dev', 'coordinator123')
      expect(navigateMock).toHaveBeenCalledWith('/', { replace: true })
    })
  })
})
