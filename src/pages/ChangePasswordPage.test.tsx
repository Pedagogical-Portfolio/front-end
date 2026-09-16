import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ChangePasswordPage } from './ChangePasswordPage'
import { useAuth } from '@/hooks/useAuth'
import { changePassword } from '@/services/authService'
import { ApiError } from '@/services/apiClient'
import type { AuthenticatedUser } from '@/services/authService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

vi.mock('@/hooks/useAuth')
vi.mock('@/services/authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authService')>()
  return { ...actual, changePassword: vi.fn() }
})

const logoutMock = vi.fn()
const refreshSessionMock = vi.fn()

function mockAuth(mustChangePassword: boolean) {
  const user: AuthenticatedUser = {
    userId: 'u-1',
    role: 'coordinator',
    schoolId: 'school-1',
    mustChangePassword,
  }
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user,
    login: vi.fn(),
    refreshSession: refreshSessionMock,
    logout: logoutMock,
  })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ChangePasswordPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ChangePasswordPage — primeiro acesso obrigatório', () => {
  it('does not render a current-password field', () => {
    mockAuth(true)
    renderPage()
    expect(screen.queryByLabelText('Senha atual')).not.toBeInTheDocument()
  })

  it('keeps Salvar disabled until every policy rule and the confirmation match', async () => {
    mockAuth(true)
    renderPage()

    const saveButton = screen.getByRole('button', { name: 'Salvar' })
    const newPasswordInput = screen.getByLabelText('Nova senha')
    expect(saveButton).toBeDisabled()

    await userEvent.type(newPasswordInput, 'fraca')
    expect(saveButton).toBeDisabled()

    await userEvent.clear(newPasswordInput)
    await userEvent.type(newPasswordInput, 'Forte123!')
    expect(saveButton).toBeDisabled()

    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'Forte123!')
    expect(saveButton).not.toBeDisabled()
  })

  it('flips the checklist item to satisfied as the password matches each rule', async () => {
    mockAuth(true)
    renderPage()

    const minLength = screen.getByText('Mínimo de 8 dígitos')
    expect(minLength.className).toContain('text-slate-soft')

    await userEvent.type(screen.getByLabelText('Nova senha'), 'Forte123!')

    // text-chalkboard (não text-chalkboard-light — contraste insuficiente
    // sobre fundo branco, mesmo tom do botão "Salvar" desta tela).
    expect(minLength.className.split(' ')).toContain('text-chalkboard')
  })

  it('Cancelar logs out instead of navigating back', async () => {
    mockAuth(true)
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(logoutMock).toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('submits without a current password and navigates home on success', async () => {
    mockAuth(true)
    vi.mocked(changePassword).mockResolvedValue({ accessToken: 'a', refreshToken: 'r' })
    renderPage()

    await userEvent.type(screen.getByLabelText('Nova senha'), 'Forte123!')
    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'Forte123!')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith({
        currentPassword: undefined,
        newPassword: 'Forte123!',
      })
      expect(refreshSessionMock).toHaveBeenCalled()
      expect(navigateMock).toHaveBeenCalledWith('/', { replace: true })
    })
  })
})

describe('ChangePasswordPage — troca voluntária', () => {
  it('renders a required current-password field', () => {
    mockAuth(false)
    renderPage()
    expect(screen.getByLabelText('Senha atual')).toBeInTheDocument()
  })

  it('requires the current password before submitting', async () => {
    mockAuth(false)
    renderPage()

    await userEvent.type(screen.getByLabelText('Nova senha'), 'Forte123!')
    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'Forte123!')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Informe a senha atual.')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('Cancelar navigates back instead of logging out', async () => {
    mockAuth(false)
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(navigateMock).toHaveBeenCalledWith(-1)
    expect(logoutMock).not.toHaveBeenCalled()
  })

  it('surfaces the API error when the current password is wrong', async () => {
    mockAuth(false)
    vi.mocked(changePassword).mockRejectedValue(
      new ApiError(401, { code: 'UNAUTHORIZED', message: 'Senha atual incorreta.' }),
    )
    renderPage()

    await userEvent.type(screen.getByLabelText('Senha atual'), 'errada')
    await userEvent.type(screen.getByLabelText('Nova senha'), 'Forte123!')
    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'Forte123!')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Senha atual incorreta.')).toBeInTheDocument()
    expect(navigateMock).not.toHaveBeenCalledWith('/', { replace: true })
  })
})
