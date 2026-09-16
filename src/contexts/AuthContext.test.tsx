import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider } from './AuthContext'
import { useAuth } from '@/hooks/useAuth'
import * as authService from '@/services/authService'
import * as tokenStorage from '@/services/token-storage'

vi.mock('@/services/authService')
vi.mock('@/services/token-storage')

function Consumer() {
  const { status, user, login, logout } = useAuth()
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="role">{user?.role ?? 'none'}</span>
      <button type="button" onClick={() => login('e@x.dev', 'pw')}>
        entrar
      </button>
      <button type="button" onClick={logout}>
        sair
      </button>
    </div>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AuthProvider', () => {
  it('resolves to unauthenticated when there is no stored token', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null)

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated')
    })
  })

  it('authenticates and exposes the user after login', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null)
    vi.mocked(authService.login).mockResolvedValue({
      accessToken: 'a',
      refreshToken: 'r',
    })
    vi.mocked(authService.fetchCurrentUser).mockResolvedValue({
      userId: 'u1',
      role: 'teacher',
      schoolId: 's1',
      mustChangePassword: false,
    })

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'))

    await userEvent.click(screen.getByRole('button', { name: 'entrar' }))

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated')
      expect(screen.getByTestId('role')).toHaveTextContent('teacher')
    })
  })

  it('clears the session on logout', async () => {
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue('token')
    vi.mocked(authService.fetchCurrentUser).mockResolvedValue({
      userId: 'u1',
      role: 'coordinator',
      schoolId: 's1',
      mustChangePassword: false,
    })

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))

    await userEvent.click(screen.getByRole('button', { name: 'sair' }))

    expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated')
    expect(authService.logout).toHaveBeenCalled()
  })
})
