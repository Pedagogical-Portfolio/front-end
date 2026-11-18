import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { GuardianLinksPage } from './GuardianLinksPage'
import * as guardianLinksService from '@/services/guardianLinksService'
import * as studentsService from '@/services/studentsService'
import type { Student } from '@/services/studentsService'

vi.mock('@/services/guardianLinksService')
vi.mock('@/services/studentsService')

const student: Student = {
  id: 's-1',
  name: 'Maria Silva',
  dateOfBirth: '2019-05-10',
  registrationNumber: null,
  contactPhone: null,
  schoolId: 'school-1',
  imageConsentGiven: true,
  imageConsentDate: null,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <GuardianLinksPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(studentsService.listStudents).mockResolvedValue({
    data: [student],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('GuardianLinksPage', () => {
  it('lists links resolving the student name', async () => {
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [
        {
          id: 'g-1',
          studentId: 's-1',
          guardianId: 'abcdef12-0000-0000-0000-000000000000',
          schoolId: 'school-1',
          permissionLevel: 'full',
          status: 'active',
          createdAt: '2026-02-01T00:00:00.000Z',
          guardianName: 'Ana Souza',
          guardianEmail: 'ana@example.com',
          studentName: 'Maria Silva',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('Ana Souza')).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
  })

  it('shows the invite token after generating a code', async () => {
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    vi.mocked(guardianLinksService.createGuardianInvite).mockResolvedValue({
      id: 'i-1',
      studentId: 's-1',
      token: 'abc123token',
      expiresAt: '2026-07-29T00:00:00.000Z',
      status: 'pending',
    })

    renderPage()
    await screen.findByText('Nenhum vínculo cadastrado')

    await userEvent.click(screen.getAllByRole('button', { name: 'Vincular responsável' })[0])
    await userEvent.click(await screen.findByRole('tab', { name: 'Gerar convite' }))
    await userEvent.selectOptions(screen.getByLabelText('Aluno'), 's-1')

    expect(
      await screen.findByText((_, element) =>
        (element?.textContent ?? '').startsWith(
          'Você está gerando um convite para o responsável de Maria Silva',
        ),
      ),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Gerar convite' }))

    expect(await screen.findByText('abc123token')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Concluir' })).toBeInTheDocument()
  })
})
