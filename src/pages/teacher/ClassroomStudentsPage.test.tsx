import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ClassroomStudentsPage } from './ClassroomStudentsPage'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as assessmentsService from '@/services/assessmentsService'
import * as officialReportPdf from '@/utils/officialReportPdf'
import type { Student } from '@/services/studentsService'
import type { AcademicTerm, ClassroomAssessmentMatrix } from '@/services/assessmentsService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

vi.mock('@/services/myClassroomsService')
vi.mock('@/services/assessmentsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/assessmentsService')>()
  return {
    ...actual,
    listAcademicTerms: vi.fn(),
    fetchClassroomMatrix: vi.fn(),
    fetchStudentOfficialReport: vi.fn(),
    fetchNetworkLogoDataUrl: vi.fn(),
  }
})
vi.mock('@/utils/officialReportPdf')

function buildStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 's-1',
    name: 'Maria Silva',
    dateOfBirth: '2019-05-10',
    registrationNumber: null,
    schoolId: 'school-1',
    imageConsentGiven: true,
    imageConsentDate: null,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

const STUDENT_1 = buildStudent({ id: 's-1', name: 'Maria Silva' })
const STUDENT_2 = buildStudent({ id: 's-2', name: 'Bruno Souza' })

const TERM_1: AcademicTerm = { id: 't-1', ordinal: 1, label: '1ª Etapa', startDate: '', endDate: '' }
const TERM_2: AcademicTerm = { id: 't-2', ordinal: 2, label: '2ª Etapa', startDate: '', endDate: '' }

const FIELDS: ClassroomAssessmentMatrix['fields'] = [
  {
    experienceField: 'O eu, o outro e o nós',
    actions: [
      { id: 'a-1', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 1', displayOrder: 1 },
      { id: 'a-2', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 2', displayOrder: 2 },
    ],
  },
]

function buildMatrix(termId: string, situations: Record<string, string>): ClassroomAssessmentMatrix {
  return {
    classroomId: 'c-1',
    classroomName: 'Maternal II',
    termId,
    students: [STUDENT_1, STUDENT_2],
    fields: FIELDS,
    situations,
  }
}

// Maria: completa na 1ª etapa (2/2 ações), parcial na 2ª (1/2).
// Bruno: nada preenchido em nenhuma das duas.
const MATRIX_TERM_1 = buildMatrix('t-1', { 's-1:a-1': 'C', 's-1:a-2': 'C' })
const MATRIX_TERM_2 = buildMatrix('t-2', { 's-1:a-1': 'PC' })

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/my-classrooms/c-1']}>
          <Routes>
            <Route path="/my-classrooms/:classroomId" element={<ClassroomStudentsPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [
      {
        id: 'c-1',
        name: 'Maternal II',
        academicYearId: 'ay-1',
        schoolId: 'school-1',
        dailyLogEnabled: false,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([STUDENT_1, STUDENT_2])
  vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([TERM_1, TERM_2])
  vi.mocked(assessmentsService.fetchClassroomMatrix).mockImplementation((_classroomId, termId) =>
    Promise.resolve(termId === 't-1' ? MATRIX_TERM_1 : MATRIX_TERM_2),
  )
})

describe('ClassroomStudentsPage', () => {
  it('lists the classroom students under the classroom name', async () => {
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Maternal II' })).toBeInTheDocument()
    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('Bruno Souza')).toBeInTheDocument()
  })

  // O progresso por etapa é o motivo de existir da tabela — sem isso, o
  // professor não sabia, só olhando a lista, quem já foi avaliado.
  it('shows the completion status of each student for each term', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(
      screen.getByRole('button', { name: 'Avaliar Maria Silva — 1ª Etapa — Concluído' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Avaliar Maria Silva — 2ª Etapa — Parcial' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Avaliar Bruno Souza — 1ª Etapa — Não preenchido' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Avaliar Bruno Souza — 2ª Etapa — Não preenchido' }),
    ).toBeInTheDocument()
  })

  it("navigates straight to that student's assessment on a direct click on the name", async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Avaliar Maria Silva' }))

    expect(navigateMock).toHaveBeenCalledWith(
      '/my-classrooms/c-1/avaliacao?studentId=s-1',
    )
  })

  // Clicar numa célula de etapa específica não pode só abrir a avaliação —
  // tem que já abrir naquela etapa, senão o professor precisa trocar de
  // etapa de novo manualmente.
  it('navigates to the assessment already on that term when clicking a status cell', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Avaliar Maria Silva — 2ª Etapa — Parcial' }),
    )

    expect(navigateMock).toHaveBeenCalledWith(
      '/my-classrooms/c-1/avaliacao?studentId=s-1&termId=t-2',
    )
  })

  // Filtro embutido na parte de cima da tela, um por etapa (mesmo padrão de
  // filtro do resto do sistema) — restringe só a coluna filtrada.
  it('narrows the rows shown when filtering a term column by status', async () => {
    renderPage()
    await screen.findByText('Maria Silva')
    expect(screen.getByText('Bruno Souza')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filtrar 1ª Etapa' }))
    await userEvent.click(screen.getByRole('option', { name: 'Concluído' }))

    // Maria está "Concluído" na 1ª etapa — continua. Bruno está "Não
    // preenchido" — some da lista.
    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
    expect(screen.queryByText('Bruno Souza')).not.toBeInTheDocument()
  })

  // Ordenar por uma coluna de etapa traz quem "precisa de atenção" (não
  // preenchido/parcial) pro topo por padrão — é o caso de uso citado no
  // pedido (o professor ver de cara quem falta avaliar).
  it('sorts by a term column status, pending students first by default', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: '1ª Etapa' }))

    const rows = screen.getAllByRole('row').slice(1) // pula o cabeçalho
    const firstRowName = within(rows[0]).queryByText(/Silva|Souza/)?.textContent
    expect(firstRowName).toBe('Bruno Souza') // não preenchido, vem primeiro
  })

  // Quem está na tabela de avaliação já está no contexto BNCC — selecionar
  // vários e pedir pra avaliar tem que ir direto pra avaliação em lote, não
  // pro formulário genérico de registro (Informativo/Avaliativo) de antes.
  it('reveals the batch assessment action after selecting a student and navigates carrying the selection', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Selecionar vários' }))
    await userEvent.click(screen.getByLabelText('Selecionar Maria Silva'))
    const openButton = await screen.findByRole('button', { name: 'Avaliar selecionados' })
    await userEvent.click(openButton)

    expect(navigateMock).toHaveBeenCalledWith('/my-classrooms/c-1/avaliacao?studentIds=s-1')
  })

  it('does not navigate when clicking the student row while in selection mode', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Selecionar vários' }))
    await userEvent.click(screen.getByLabelText('Selecionar Maria Silva'))

    expect(navigateMock).not.toHaveBeenCalledWith(
      expect.stringContaining('/registros/novo'),
    )
    expect(navigateMock).not.toHaveBeenCalledWith(
      expect.stringContaining('/avaliacao'),
    )
  })

  it('hides the "Diário" button when the classroom does not have it enabled', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(screen.queryByRole('button', { name: 'Diário' })).not.toBeInTheDocument()
  })

  it('shows and navigates to the "Diário" page when the classroom has it enabled', async () => {
    vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
      data: [
        {
          id: 'c-1',
          name: 'Maternal II',
          academicYearId: 'ay-1',
          schoolId: 'school-1',
          dailyLogEnabled: true,
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Diário' }))

    expect(navigateMock).toHaveBeenCalledWith('/my-classrooms/c-1/diario')
  })

  // Baixar o relatório de 1 aluno direto da listagem, sem passar pela
  // seleção em lote — item explícito do pedido.
  it('downloads the official report of a single student without going through batch selection', async () => {
    const report = {
      student: { id: 's-1', name: 'Maria Silva' },
      classroomName: 'Maternal II',
      teacherNames: ['Camila'],
      academicYear: 2026,
      terms: [TERM_1, TERM_2],
      fields: FIELDS,
      situations: MATRIX_TERM_1.situations,
      network: {
        brandLine: null,
        headerLine1: null,
        headerLine2: null,
        headerLine3: null,
        footerLine: null,
        hasLogo: false,
      },
      schoolName: 'Escola Municipal',
    }
    vi.mocked(assessmentsService.fetchStudentOfficialReport).mockResolvedValue(report)
    const saveMock = vi.fn()
    vi.mocked(officialReportPdf.buildOfficialReportPdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof officialReportPdf.buildOfficialReportPdf>)

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Baixar relatório oficial de Maria Silva' }),
    )

    await waitFor(() => expect(saveMock).toHaveBeenCalledWith('relatorio-Maria Silva.pdf'))
    expect(assessmentsService.fetchNetworkLogoDataUrl).not.toHaveBeenCalled()
    // Não passou pela tela de seleção em lote nem pela de relatórios.
    expect(navigateMock).not.toHaveBeenCalled()
  })
})
