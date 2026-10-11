import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { CoordinatorsPage } from './CoordinatorsPage'
import * as coordinatorsService from '@/services/coordinatorsService'
import * as schoolsService from '@/services/schoolsService'
import { ApiError } from '@/services/apiClient'

vi.mock('@/services/coordinatorsService')
vi.mock('@/services/schoolsService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <CoordinatorsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(schoolsService.listSchools).mockResolvedValue([
    { id: 'school-1', name: 'Escola Piloto', status: 'active' },
  ])
})

describe('CoordinatorsPage', () => {
  it('lists coordinators with name, email and school', async () => {
    vi.mocked(coordinatorsService.listCoordinators).mockResolvedValue({
      data: [
        {
          id: 'c-1',
          name: 'Coordenadora Ana',
          email: 'ana@escola.dev',
          phone: '(11) 98765-4321',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Coordenadora Ana')).toBeInTheDocument()
    expect(screen.getByText('ana@escola.dev')).toBeInTheDocument()
    expect(await screen.findByText('Escola Piloto')).toBeInTheDocument()
  })

  it('shows the temporary password after creating a coordinator', async () => {
    vi.mocked(coordinatorsService.listCoordinators).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    vi.mocked(coordinatorsService.createCoordinator).mockResolvedValue({
      id: 'c-2',
      name: 'Nova Coordenadora',
      email: 'nova@escola.dev',
      phone: '(11) 98765-4321',
      schoolId: 'school-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      temporaryPassword: 'Temp0raria!',
    })

    renderPage()
    await screen.findByText('Nenhum coordenador cadastrado')

    await userEvent.click(screen.getByRole('button', { name: 'Novo coordenador' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Nova Coordenadora')
    await userEvent.type(screen.getByLabelText('E-mail'), 'nova@escola.dev')
    await userEvent.type(screen.getByLabelText('Telefone'), '11987654321')
    await userEvent.selectOptions(await screen.findByLabelText('Escola'), 'school-1')
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Temp0raria!')).toBeInTheDocument()
  })

  it('edits a coordinator, keeping the form open with the reason when the e-mail is taken', async () => {
    const coordinator = {
      id: 'c-1',
      name: 'Coordenadora Ana',
      email: 'ana@escola.dev',
      phone: '(11) 98765-4321',
      schoolId: 'school-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    }
    vi.mocked(coordinatorsService.listCoordinators).mockResolvedValue({
      data: [coordinator],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(coordinatorsService.updateCoordinator)
      .mockRejectedValueOnce(
        new ApiError(409, { code: 'CONFLICT', message: 'Já existe um usuário com este e-mail' }),
      )
      .mockResolvedValueOnce({ ...coordinator, email: 'ana.souza@escola.dev' })

    renderPage()
    await screen.findByText('Coordenadora Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))

    const emailInput = await screen.findByLabelText('E-mail')
    expect(emailInput).toHaveValue('ana@escola.dev')
    await userEvent.clear(emailInput)
    await userEvent.type(emailInput, 'repetido@escola.dev')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar dados' }))

    expect(await screen.findByText('Já existe um usuário com este e-mail')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveValue('repetido@escola.dev')

    await userEvent.clear(emailInput)
    await userEvent.type(emailInput, 'ana.souza@escola.dev')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar dados' }))

    expect(coordinatorsService.updateCoordinator).toHaveBeenLastCalledWith('c-1', {
      name: 'Coordenadora Ana',
      email: 'ana.souza@escola.dev',
      phone: '(11) 98765-4321',
    })
    expect(await screen.findByText('Dados do coordenador atualizados.')).toBeInTheDocument()
  })
})
