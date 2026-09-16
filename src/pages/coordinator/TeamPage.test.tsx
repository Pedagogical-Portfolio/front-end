import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { TeamPage } from './TeamPage'
import * as teachersService from '@/services/teachersService'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'

vi.mock('@/services/teachersService')
vi.mock('@/services/teacherAssignmentsService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <TeamPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
})

describe('TeamPage', () => {
  it('lists teachers with name and email', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [
        {
          id: 't-1',
          name: 'Prof. Ana',
          email: 'ana@escola.dev',
          phone: '(11) 98765-4321',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Prof. Ana')).toBeInTheDocument()
    expect(screen.getByText('ana@escola.dev')).toBeInTheDocument()
  })

  it('shows the temporary password after creating a teacher (same flow as Coordinator creation)', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(teachersService.createTeacher).mockResolvedValue({
      id: 't-2',
      name: 'Novo Professor',
      email: 'novo@escola.dev',
      phone: '(11) 98765-4321',
      schoolId: 'school-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      temporaryPassword: 'Nov4321',
    })

    renderPage()
    await screen.findByText(/Nenhum professor ativo/)

    await userEvent.click(screen.getByRole('button', { name: 'Novo professor' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Novo Professor')
    await userEvent.type(screen.getByLabelText('E-mail'), 'novo@escola.dev')
    await userEvent.type(screen.getByLabelText('Telefone'), '11987654321')

    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Nov4321')).toBeInTheDocument()
  })

  it('deactivates a teacher after confirming', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [
        {
          id: 't-1',
          name: 'Prof. Ana',
          email: 'ana@escola.dev',
          phone: '(11) 98765-4321',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(teachersService.toggleTeacherStatus).mockResolvedValue({
      id: 't-1',
      name: 'Prof. Ana',
      email: 'ana@escola.dev',
      phone: '(11) 98765-4321',
      schoolId: 'school-1',
      status: 'inactive',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderPage()
    await screen.findByText('Prof. Ana')

    await userEvent.click(screen.getByRole('button', { name: 'Inativar' }))
    const confirmButtons = await screen.findAllByRole('button', { name: 'Inativar' })
    await userEvent.click(confirmButtons[confirmButtons.length - 1])

    expect(teachersService.toggleTeacherStatus).toHaveBeenCalledWith('t-1', 'inactive')
  })
})
