import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ClassContentPage } from './ClassContentPage'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as bnccService from '@/services/bnccService'
import * as classContentService from '@/services/classContentService'
import * as classroomsService from '@/services/classroomsService'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as teachersService from '@/services/teachersService'
import * as enrollmentsService from '@/services/enrollmentsService'
import * as studentsService from '@/services/studentsService'
import * as educationNetworkService from '@/services/educationNetworkService'
import * as classContentPdf from '@/utils/classContentPdf'
import { useAuth } from '@/hooks/useAuth'
import type { Student } from '@/services/studentsService'

vi.mock('@/services/myClassroomsService')
vi.mock('@/services/bnccService')
vi.mock('@/services/classContentService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/teacherAssignmentsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/enrollmentsService')
vi.mock('@/services/studentsService')
vi.mock('@/services/educationNetworkService')
vi.mock('@/utils/classContentPdf')
vi.mock('@/hooks/useAuth')

const CLASSROOM = {
  id: 'c-1',
  name: 'Maternal II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: true,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

const STUDENT_A: Student = {
  id: 's-1',
  name: 'Maria Silva',
  dateOfBirth: '2019-05-10',
  registrationNumber: null,
  schoolId: 'school-1',
  imageConsentGiven: true,
  imageConsentDate: null,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/my-classrooms/c-1/conteudo-diario']}>
          <Routes>
            <Route
              path="/my-classrooms/:classroomId/conteudo-diario"
              element={<ClassContentPage />}
            />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'u-1', role: 'teacher', schoolId: 'school-1', mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [CLASSROOM],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([STUDENT_A])
  vi.mocked(bnccService.listBnccCompetencies).mockResolvedValue([
    {
      id: 'bncc-1',
      code: 'EI-EO-01',
      description: 'Conviver com crianças e adultos',
      experienceField: 'O eu, o outro e o nós',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'bncc-2',
      code: 'EI-CG-01',
      description: 'Explorar o próprio corpo',
      experienceField: 'Corpo, gestos e movimentos',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ])
  vi.mocked(classContentService.listClassContents).mockResolvedValue([])
  vi.mocked(educationNetworkService.fetchEducationNetwork).mockResolvedValue({
    id: 'net-1',
    name: 'Rede Municipal',
    brandLine: null,
    headerLine1: null,
    headerLine2: null,
    headerLine3: null,
    footerLine: null,
    logoPath: null,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
  })
})

describe('ClassContentPage', () => {
  it('shows the days of the week with no content registered yet', async () => {
    renderPage()

    expect(await screen.findAllByText(/Nenhum conteúdo registrado ainda/)).not.toHaveLength(0)
  })

  it('adds a new content entry for a day through the modal', async () => {
    vi.mocked(classContentService.createClassContent).mockResolvedValue({
      id: 'content-1',
      schoolId: 'school-1',
      classroomId: 'c-1',
      date: '2026-01-01',
      text: 'Rodinha de conversa',
      experienceFields: ['O eu, o outro e o nós'],
      highlightedStudentIds: [],
      recordedById: 'teacher-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderPage()
    await screen.findAllByText(/Nenhum conteúdo registrado ainda/)

    const addButtons = screen.getAllByRole('button', { name: 'Adicionar conteúdo do dia' })
    await userEvent.click(addButtons[0]!)

    await screen.findByText(/Novo conteúdo/)
    await userEvent.type(screen.getByLabelText('Atividade'), 'Rodinha de conversa')

    // MultiSelect abre num dropdown ao clicar — mesmo padrão do resto do
    // sistema (Select/MultiSelect compartilhados).
    await userEvent.click(screen.getByText('Selecione'))
    await userEvent.click(await screen.findByText('O eu, o outro e o nós'))

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(classContentService.createClassContent).toHaveBeenCalledWith(
      expect.objectContaining({
        classroomId: 'c-1',
        text: 'Rodinha de conversa',
        experienceFields: ['O eu, o outro e o nós'],
      }),
    )
  })

  it('switches to the "Por Campo" grouping', async () => {
    vi.mocked(classContentService.listClassContents).mockResolvedValue([
      {
        id: 'content-1',
        schoolId: 'school-1',
        classroomId: 'c-1',
        date: '2026-01-01',
        text: 'Rodinha de conversa',
        experienceFields: ['O eu, o outro e o nós'],
        highlightedStudentIds: [],
        recordedById: 'teacher-1',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ])

    renderPage()
    // A visão padrão é "Por Dia", agrupada pela semana atual — o mock de
    // conteúdo abaixo é de uma data fixa (2026-01-01), que pode cair fora da
    // semana corrente; "Por Campo" agrupa a MESMA lista sem esse filtro
    // visual por dia, então é onde a asserção deve ocorrer.
    await screen.findByText('Semana')

    await userEvent.click(screen.getByRole('button', { name: 'Por Campo' }))

    expect(await screen.findByText('Rodinha de conversa')).toBeInTheDocument()
    expect(screen.getAllByText('O eu, o outro e o nós').length).toBeGreaterThan(0)
  })

  // Seção 4 do pedido: busca por texto — não há "nome" de aluno aqui
  // (conteúdo é por turma), então filtra a atividade descrita.
  it('filters entries by activity text', async () => {
    vi.mocked(classContentService.listClassContents).mockResolvedValue([
      {
        id: 'content-1',
        schoolId: 'school-1',
        classroomId: 'c-1',
        date: '2026-01-01',
        text: 'Rodinha de conversa',
        experienceFields: ['O eu, o outro e o nós'],
        highlightedStudentIds: [],
        recordedById: 'teacher-1',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'content-2',
        schoolId: 'school-1',
        classroomId: 'c-1',
        date: '2026-01-02',
        text: 'Pintura com guache',
        experienceFields: ['Corpo, gestos e movimentos'],
        highlightedStudentIds: [],
        recordedById: 'teacher-1',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ])

    renderPage()
    await screen.findByText('Semana')
    await userEvent.click(screen.getByRole('button', { name: 'Por Campo' }))
    await screen.findByText('Rodinha de conversa')
    expect(screen.getByText('Pintura com guache')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Buscar conteúdo'), 'guache')

    expect(screen.queryByText('Rodinha de conversa')).not.toBeInTheDocument()
    expect(screen.getByText('Pintura com guache')).toBeInTheDocument()
  })

  // PDF do conteúdo aplicado (seção 3) — mesmo componente de
  // cabeçalho/rodapé institucional do relatório oficial.
  it('downloads the applied content as a PDF using the shared institutional header', async () => {
    vi.mocked(classContentService.listClassContents).mockResolvedValue([
      {
        id: 'content-1',
        schoolId: 'school-1',
        classroomId: 'c-1',
        date: '2026-01-01',
        text: 'Rodinha de conversa',
        experienceFields: ['O eu, o outro e o nós'],
        highlightedStudentIds: [],
        recordedById: 'teacher-1',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ])
    const saveMock = vi.fn()
    vi.mocked(classContentPdf.buildClassContentPdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof classContentPdf.buildClassContentPdf>)

    renderPage()
    await screen.findByText('Semana')

    await userEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))

    await vi.waitFor(() => expect(saveMock).toHaveBeenCalled())
    expect(classContentPdf.buildClassContentPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        classroomName: 'Maternal II',
        contents: expect.arrayContaining([
          expect.objectContaining({ id: 'content-1' }),
        ]),
      }),
      null,
    )
  })

  // Seção 7: Coordenador em modo leitura não pode adicionar, editar nem
  // remover conteúdo — só ver o que já foi registrado.
  it('hides every write control for a coordinator viewing read-only', async () => {
    vi.mocked(useAuth).mockReturnValue({
      status: 'authenticated',
      user: { userId: 'u-2', role: 'coordinator', schoolId: 'school-1', mustChangePassword: false },
      login: vi.fn(),
      refreshSession: vi.fn(),
      logout: vi.fn(),
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [CLASSROOM],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [
        {
          id: 'ta-1',
          teacherId: 't-1',
          classroomId: 'c-1',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [
        {
          id: 't-1',
          name: 'Profa. Ana',
          email: 'ana@escola.com',
          phone: null,
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [
        {
          id: 'enr-1',
          studentId: STUDENT_A.id,
          classroomId: 'c-1',
          schoolId: 'school-1',
          startDate: '2026-01-01',
          endDate: null,
          status: 'active' as const,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [STUDENT_A],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(classContentService.listClassContents).mockResolvedValue([
      {
        id: 'content-1',
        schoolId: 'school-1',
        classroomId: 'c-1',
        date: '2026-01-01',
        text: 'Rodinha de conversa',
        experienceFields: ['O eu, o outro e o nós'],
        highlightedStudentIds: [],
        recordedById: 'teacher-1',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ])

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/turmas/c-1/conteudo-diario']}>
            <Routes>
              <Route path="/turmas/:classroomId/conteudo-diario" element={<ClassContentPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Semana')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Adicionar conteúdo do dia' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remover' })).not.toBeInTheDocument()
  })
})
