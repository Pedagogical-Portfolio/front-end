import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { StudentsPage } from './StudentsPage'
import * as studentsService from '@/services/studentsService'
import type { Student } from '@/services/studentsService'

vi.mock('@/services/studentsService')

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 'student-1',
    name: 'Maria Silva',
    dateOfBirth: '2019-05-10',
    registrationNumber: null,
    schoolId: 'school-1',
    imageConsentGiven: false,
    imageConsentDate: null,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <StudentsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('StudentsPage', () => {
  it('renders students in a table', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [
        makeStudent(),
        makeStudent({ id: 'student-2', name: 'João Pedro', dateOfBirth: '2020-03-15' }),
      ],
      meta: { page: 1, pageSize: 20, total: 2 },
    })

    renderPage()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('João Pedro')).toBeInTheDocument()
    expect(screen.getByText('10/05/2019')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Aluno' })).toBeInTheDocument()
  })

  it('shows the empty state when there are no students', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })

    renderPage()

    expect(await screen.findByText('Nenhum aluno cadastrado')).toBeInTheDocument()
  })

  it('sends the debounced search term to the service', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [makeStudent()],
      meta: { page: 1, pageSize: 20, total: 1 },
    })

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.type(screen.getByLabelText('Buscar'), 'maria')

    await waitFor(() => {
      expect(studentsService.listStudents).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'maria' }),
      )
    })
  })

  it('opens the create modal from the toolbar', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })

    renderPage()
    await screen.findByText('Nenhum aluno cadastrado')

    await userEvent.click(screen.getByRole('button', { name: 'Novo aluno' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome do aluno')).toBeInTheDocument()
  })
})
