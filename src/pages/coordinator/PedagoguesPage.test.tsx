import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { PedagoguesPage } from './PedagoguesPage'
import * as pedagoguesService from '@/services/pedagoguesService'

vi.mock('@/services/pedagoguesService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <PedagoguesPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('PedagoguesPage', () => {
  it('lists pedagogues with name and email', async () => {
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [
        {
          id: 'p-1',
          name: 'Pedagoga Ana',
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

    expect(await screen.findByText('Pedagoga Ana')).toBeInTheDocument()
    expect(screen.getByText('ana@escola.dev')).toBeInTheDocument()
  })

  it('shows the temporary password after creating a pedagogue (same flow as Professor/Coordinator creation)', async () => {
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    vi.mocked(pedagoguesService.createPedagogue).mockResolvedValue({
      id: 'p-2',
      name: 'Novo Pedagogo',
      email: 'novo@escola.dev',
      phone: '(11) 98765-4321',
      schoolId: 'school-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      temporaryPassword: 'Nov4321',
    })

    renderPage()
    await screen.findByText(/Nenhum pedagogo ativo/)

    await userEvent.click(screen.getByRole('button', { name: 'Novo pedagogo' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Novo Pedagogo')
    await userEvent.type(screen.getByLabelText('E-mail'), 'novo@escola.dev')
    await userEvent.type(screen.getByLabelText('Telefone'), '11987654321')

    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Nov4321')).toBeInTheDocument()
  })

  it('deactivates a pedagogue after confirming', async () => {
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [
        {
          id: 'p-1',
          name: 'Pedagoga Ana',
          email: 'ana@escola.dev',
          phone: '(11) 98765-4321',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(pedagoguesService.togglePedagogueStatus).mockResolvedValue({
      id: 'p-1',
      name: 'Pedagoga Ana',
      email: 'ana@escola.dev',
      phone: '(11) 98765-4321',
      schoolId: 'school-1',
      status: 'inactive',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderPage()
    await screen.findByText('Pedagoga Ana')

    await userEvent.click(screen.getByRole('button', { name: 'Inativar' }))
    const confirmButtons = await screen.findAllByRole('button', { name: 'Inativar' })
    await userEvent.click(confirmButtons[confirmButtons.length - 1])

    expect(pedagoguesService.togglePedagogueStatus).toHaveBeenCalledWith('p-1', 'inactive')
  })
})
