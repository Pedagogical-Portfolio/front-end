import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { UsersPage } from './UsersPage'
import * as teachersService from '@/services/teachersService'
import * as pedagoguesService from '@/services/pedagoguesService'
import * as principalsService from '@/services/principalsService'

vi.mock('@/services/teachersService')
vi.mock('@/services/pedagoguesService')
vi.mock('@/services/principalsService')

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
  vi.mocked(principalsService.listPrincipals).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
})

describe('UsersPage', () => {
  it('shows a load failure instead of claiming the school has no accounts, and retries', async () => {
    vi.mocked(teachersService.listTeachers).mockRejectedValue(new Error('offline'))
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderPage()

    expect(await screen.findByText('Não foi possível carregar a equipe')).toBeInTheDocument()
    expect(screen.queryByText(/Nenhuma conta/)).not.toBeInTheDocument()

    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Prof. Ana')).toBeInTheDocument()
  })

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

  it('creates a pedagogue account when Pedagogo is chosen in Nova conta', async () => {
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
    await screen.findByText(/Nenhuma conta ainda/)

    await userEvent.click(screen.getByRole('button', { name: 'Nova conta' }))
    await userEvent.selectOptions(screen.getByLabelText('Perfil de acesso'), 'pedagogue')
    const accessToggle = screen.getByRole('button', { name: 'O que o Pedagogo acessa' })
    expect(accessToggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(accessToggle)
    expect(
      screen.getByText('Relatórios de todas as turmas: revisa, aprova ou devolve as entregas'),
    ).toBeInTheDocument()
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

  it('creates a principal account when Diretor is chosen in Nova conta', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(principalsService.createPrincipal).mockResolvedValue({
      ...PEDAGOGUE,
      id: 'd-1',
      name: 'Diretora Carla',
      temporaryPassword: 'Car678',
    })

    renderPage()
    await screen.findByText(/Nenhuma conta ainda/)

    await userEvent.click(screen.getByRole('button', { name: 'Nova conta' }))
    await userEvent.selectOptions(screen.getByLabelText('Perfil de acesso'), 'principal')
    await userEvent.type(screen.getByLabelText('Nome'), 'Diretora Carla')
    await userEvent.type(screen.getByLabelText('E-mail'), 'carla@escola.dev')
    await userEvent.type(screen.getByLabelText('Telefone'), '11912345678')
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Car678')).toBeInTheDocument()
    expect(principalsService.createPrincipal).toHaveBeenCalledWith({
      name: 'Diretora Carla',
      email: 'carla@escola.dev',
      phone: '(11) 91234-5678',
    })
  })

  it('lists principals alongside the rest of the team, each with an Editar button', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(principalsService.listPrincipals).mockResolvedValue({
      data: [{ ...PEDAGOGUE, id: 'd-1', name: 'Diretora Carla' }],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Diretora Carla')).toBeInTheDocument()
    expect(screen.getAllByText('Diretor').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(2)
  })

  it('explains what every profile can access in a modal opened from a button', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderPage()
    await screen.findByText(/Nenhuma conta ainda/)
    expect(screen.queryByText(/Não vê alunos de outras turmas/)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'O que cada perfil acessa' }))

    const dialog = await screen.findByRole('dialog', { name: 'O que cada perfil acessa' })
    expect(dialog).toHaveTextContent('Não vê alunos de outras turmas')
    expect(dialog).toHaveTextContent('Altera, encerra ou cancela as entregas de cada etapa')
    expect(dialog).toHaveTextContent('Contas de Coordenador são criadas pelo Suporte')

    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'O que cada perfil acessa' }),
      ).not.toBeInTheDocument(),
    )
  })
})
