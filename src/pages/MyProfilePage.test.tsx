import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/contexts/ToastContext'
import { MyProfilePage } from './MyProfilePage'
import { useAuth } from '@/hooks/useAuth'
import * as authService from '@/services/authService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/authService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/authService')>()),
  updateOwnProfile: vi.fn(),
}))

const refreshSession = vi.fn()

function renderAs(role: 'coordinator' | 'teacher') {
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: {
      userId: 'u-1',
      role,
      schoolId: 'school-1',
      mustChangePassword: false,
      name: 'Ana Souza',
      email: 'ana@escola.dev',
      phone: '(11) 98765-4321',
    },
    login: vi.fn(),
    refreshSession,
    logout: vi.fn(),
  })
  return render(
    <MemoryRouter>
      <ToastProvider>
        <MyProfilePage />
      </ToastProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MyProfilePage', () => {
  it('saves the own name and phone and refreshes the signed-in user', async () => {
    vi.mocked(authService.updateOwnProfile).mockResolvedValue({
      userId: 'u-1',
      role: 'coordinator',
      schoolId: 'school-1',
      mustChangePassword: false,
    })
    renderAs('coordinator')

    expect(screen.getByRole('button', { name: 'Salvar dados' })).toBeDisabled()
    const nameInput = screen.getByLabelText('Nome')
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

  it('shows the e-mail read-only, saying who can change it', () => {
    renderAs('coordinator')

    expect(screen.getByLabelText('E-mail')).toBeDisabled()
    expect(screen.getByText(/fale com o Suporte/)).toBeInTheDocument()
  })

  it('points a teacher to the school coordination for an e-mail change', () => {
    renderAs('teacher')

    expect(screen.getByText(/fale com a coordenação da escola/)).toBeInTheDocument()
    expect(screen.getByText('Professor')).toBeInTheDocument()
  })
})
