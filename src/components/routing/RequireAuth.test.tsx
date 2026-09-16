import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './RequireAuth'
import { useAuth } from '@/hooks/useAuth'
import type { AuthenticatedUser, UserRole } from '@/services/authService'

vi.mock('@/hooks/useAuth')

function mockAuth(overrides: {
  status?: 'loading' | 'authenticated' | 'unauthenticated'
  mustChangePassword?: boolean
  role?: UserRole
}) {
  const { status = 'authenticated', mustChangePassword = false, role = 'coordinator' } = overrides
  const user: AuthenticatedUser | null =
    status === 'authenticated' ? { userId: 'u-1', role, schoolId: 'school-1', mustChangePassword } : null
  vi.mocked(useAuth).mockReturnValue({
    status,
    user,
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
}

function renderWithRoutes(initialPath: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<div>Tela de login</div>} />
        <Route path="/trocar-senha" element={<div>Tela de trocar senha</div>} />
        <Route path="/" element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('RequireAuth', () => {
  it('shows a loading state while the session is resolving', () => {
    mockAuth({ status: 'loading' })
    renderWithRoutes('/', <RequireAuth>Conteúdo protegido</RequireAuth>)
    expect(screen.getByText(/Carregando sua conta/)).toBeInTheDocument()
  })

  it('redirects to /login when unauthenticated', () => {
    mockAuth({ status: 'unauthenticated' })
    renderWithRoutes('/', <RequireAuth>Conteúdo protegido</RequireAuth>)
    expect(screen.getByText('Tela de login')).toBeInTheDocument()
  })

  it('redirects to /trocar-senha when the account still owes a password change', () => {
    mockAuth({ mustChangePassword: true })
    renderWithRoutes('/', <RequireAuth>Conteúdo protegido</RequireAuth>)
    expect(screen.getByText('Tela de trocar senha')).toBeInTheDocument()
  })

  it('renders children on /trocar-senha itself even with the flag set (no redirect loop)', () => {
    mockAuth({ mustChangePassword: true })
    renderWithRoutes(
      '/',
      <RequireAuth allowMustChangePassword>Conteúdo protegido</RequireAuth>,
    )
    expect(screen.getByText('Conteúdo protegido')).toBeInTheDocument()
  })

  it('renders children normally once the password has been changed', () => {
    mockAuth({ mustChangePassword: false })
    renderWithRoutes('/', <RequireAuth>Conteúdo protegido</RequireAuth>)
    expect(screen.getByText('Conteúdo protegido')).toBeInTheDocument()
  })
})
