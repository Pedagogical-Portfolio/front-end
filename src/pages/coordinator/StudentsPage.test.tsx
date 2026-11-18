import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { StudentsPage } from './StudentsPage'
import * as studentsService from '@/services/studentsService'
import * as classroomsService from '@/services/classroomsService'
import type { Student } from '@/services/studentsService'
import type { Classroom } from '@/services/classroomsService'

vi.mock('@/services/studentsService')
vi.mock('@/services/classroomsService')

function makeClassroom(overrides: Partial<Classroom> = {}): Classroom {
  return {
    id: 'classroom-1',
    name: 'Maternal I',
    academicYearId: 'year-1',
    schoolId: 'school-1',
    dailyLogEnabled: false,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as Classroom
}

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 'student-1',
    name: 'Maria Silva',
    dateOfBirth: '2019-05-10',
    registrationNumber: null,
    contactPhone: null,
    schoolId: 'school-1',
    imageConsentGiven: false,
    imageConsentDate: null,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderPage(initialEntry = '/students') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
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
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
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
  it('opens the create form right away when coming from the "Novo aluno" shortcut', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })

    renderPage('/students?novo=1')

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome do aluno')).toBeInTheDocument()
  })

  it('enrolls the new student in the chosen classroom, offering only active classrooms', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [
        makeClassroom(),
        makeClassroom({ id: 'classroom-2', name: 'Turma Antiga', status: 'inactive' }),
      ],
      meta: { page: 1, pageSize: 100, total: 2 },
    })
    vi.mocked(studentsService.createStudent).mockResolvedValue(makeStudent())

    renderPage()
    await screen.findByText('Nenhum aluno cadastrado')
    await userEvent.click(screen.getByRole('button', { name: 'Novo aluno' }))

    await userEvent.type(screen.getByLabelText('Nome do aluno'), 'Ana Souza')
    await userEvent.type(screen.getByLabelText('Data de nascimento (DD/MM/AAAA)'), '10032021')
    const classroomSelect = screen.getByLabelText('Turma') as HTMLSelectElement
    await waitFor(() =>
      expect(Array.from(classroomSelect.options).map((option) => option.text)).toEqual([
        'Sem turma por enquanto',
        'Maternal I',
      ]),
    )
    await userEvent.selectOptions(classroomSelect, 'classroom-1')
    await userEvent.click(screen.getByRole('button', { name: 'Criar aluno' }))

    await waitFor(() =>
      expect(vi.mocked(studentsService.createStudent).mock.calls[0][0]).toMatchObject({
        name: 'Ana Souza',
        dateOfBirth: '2021-03-10',
        classroomId: 'classroom-1',
      }),
    )
  })
})
