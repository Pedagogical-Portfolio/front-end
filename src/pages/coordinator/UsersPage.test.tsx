import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { UsersPage } from './UsersPage'
import * as teachersService from '@/services/teachersService'
import * as pedagoguesService from '@/services/pedagoguesService'

vi.mock('@/services/teachersService')
vi.mock('@/services/pedagoguesService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <UsersPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const TEACHER = {
  id: 't-1',
  name: 'Prof. Ana',
  email: 'ana@escola.dev',
  phone: '(11) 98765-4321',
  schoolId: 'school-1',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

const PEDAGOGUE = {
  id: 'p-1',
  name: 'Pedagoga Bia',
  email: 'bia@escola.dev',
  phone: '(11) 91234-5678',
  schoolId: 'school-1',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('UsersPage', () => {
  it('lists teachers and pedagogues merged in a single table', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [PEDAGOGUE],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Prof. Ana')).toBeInTheDocument()
    expect(screen.getByText('Pedagoga Bia')).toBeInTheDocument()
    // "Professor"/"Pedagogo" também aparecem como <option> do filtro de
    // perfil — getAllByText porque o rótulo se repete no badge da linha.
    expect(screen.getAllByText('Professor').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Pedagogo').length).toBeGreaterThan(0)
  })

  it('filters the merged list by perfil de acesso', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [PEDAGOGUE],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()
    await screen.findByText('Prof. Ana')

    await userEvent.selectOptions(
      screen.getByLabelText('Filtrar por perfil de acesso'),
      'pedagogue',
    )

    expect(screen.queryByText('Prof. Ana')).not.toBeInTheDocument()
    expect(screen.getByText('Pedagoga Bia')).toBeInTheDocument()
  })

  it('creates a pedagogue account when Pedagogo is chosen in Novo usuário', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(pedagoguesService.createPedagogue).mockResolvedValue({
      ...PEDAGOGUE,
      id: 'p-2',
      temporaryPassword: 'Bia678',
    })

    renderPage()
    await screen.findByText(/Nenhum usuário ativo/)

    await userEvent.click(screen.getByRole('button', { name: 'Novo usuário' }))
    await userEvent.selectOptions(screen.getByLabelText('Perfil de acesso'), 'pedagogue')
    await userEvent.type(screen.getByLabelText('Nome'), 'Pedagoga Bia')
    await userEvent.type(screen.getByLabelText('E-mail'), 'bia@escola.dev')
    await userEvent.type(screen.getByLabelText('Telefone'), '11912345678')

    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Bia678')).toBeInTheDocument()
    expect(pedagoguesService.createPedagogue).toHaveBeenCalledWith({
      name: 'Pedagoga Bia',
      email: 'bia@escola.dev',
      phone: '(11) 91234-5678',
    })
    expect(teachersService.createTeacher).not.toHaveBeenCalled()
  })

  it('deactivates a teacher using the teacher-specific status endpoint', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(teachersService.toggleTeacherStatus).mockResolvedValue({
      ...TEACHER,
      status: 'inactive',
    })

    renderPage()
    await screen.findByText('Prof. Ana')

    await userEvent.click(screen.getByRole('button', { name: 'Inativar' }))
    const confirmButtons = await screen.findAllByRole('button', { name: 'Inativar' })
    await userEvent.click(confirmButtons[confirmButtons.length - 1])

    expect(teachersService.toggleTeacherStatus).toHaveBeenCalledWith('t-1', 'inactive')
  })
})
