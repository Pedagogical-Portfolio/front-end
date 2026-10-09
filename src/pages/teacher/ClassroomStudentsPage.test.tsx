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

// Maria: preenchida na 1ª etapa (2/2 ações), pendente na 2ª (1/2).
// Bruno: nada preenchido em nenhuma das duas (também pendente).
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
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('Bruno Souza')).toBeInTheDocument()
  })

  // Mesma causa raiz corrigida em AssessmentFillPage: uma turma cujo ciclo
  // letivo ainda não tem etapa nenhuma cadastrada precisa dizer isso
  // claramente, nunca cair silenciosamente em "Nenhuma ação cadastrada"
  // (mensagem errada) ou ficar em branco repetindo a mesma consulta vazia.
  it('shows a clear empty state when the classroom academic year has no terms yet', async () => {
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([])

    renderPage()

    expect(
      await screen.findByText('Nenhuma etapa cadastrada para este ciclo letivo'),
    ).toBeInTheDocument()
    expect(assessmentsService.fetchClassroomMatrix).not.toHaveBeenCalled()
  })

  // Seção 4 do pedido: busca por nome — só afeta o que é mostrado; o
  // "Baixar PDF" (todos os alunos) continua usando a turma inteira.
  it('filters the roster by student name', async () => {
    renderPage()
    await screen.findByText('Maria Silva')
    expect(screen.getByText('Bruno Souza')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Buscar aluno'), 'Maria')

    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
    expect(screen.queryByText('Bruno Souza')).not.toBeInTheDocument()
  })

  // Seção 5 do pedido: paginação padrão (mesmo componente de Turmas) no
  // rodapé da tabela.
  it('shows the standard pagination footer under the roster table', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(screen.getByText('2 aluno(s)')).toBeInTheDocument()
    expect(screen.getByLabelText('Linhas por página')).toBeInTheDocument()
  })

  // O progresso por etapa é o motivo de existir da tabela — sem isso, o
  // professor não sabia, só olhando a lista, quem já foi avaliado.
  it('shows the completion status of each student for each term', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(
      screen.getByRole('button', { name: 'Avaliar Maria Silva — 1ª Etapa — Preenchido' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Avaliar Maria Silva — 2ª Etapa — Pendente' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Avaliar Bruno Souza — 1ª Etapa — Pendente' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Avaliar Bruno Souza — 2ª Etapa — Pendente' }),
    ).toBeInTheDocument()
  })

  it("navigates straight to that student's assessment on a direct click on the name", async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Avaliar Maria Silva' }))

    expect(navigateMock).toHaveBeenCalledWith(
      '/my-classrooms/c-1/avaliacao/preencher?studentId=s-1',
    )
  })

  // Clicar numa célula de etapa específica não pode só abrir a avaliação —
  // tem que já abrir naquela etapa, senão o professor precisa trocar de
  // etapa de novo manualmente.
  it('navigates to the assessment already on that term when clicking a status cell', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Avaliar Maria Silva — 2ª Etapa — Pendente' }),
    )

    expect(navigateMock).toHaveBeenCalledWith(
      '/my-classrooms/c-1/avaliacao/preencher?studentId=s-1&termId=t-2',
    )
  })

  // Filtro embutido na parte de cima da tela, um por etapa (mesmo padrão de
  // filtro do resto do sistema) — restringe só a coluna filtrada.
  it('narrows the rows shown when filtering a term column by status', async () => {
    renderPage()
    await screen.findByText('Maria Silva')
    expect(screen.getByText('Bruno Souza')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Filtrar 1ª Etapa' }))
    await userEvent.click(screen.getByRole('option', { name: 'Preenchido' }))

    // Maria está "Preenchido" na 1ª etapa — continua. Bruno está
    // "Pendente" — some da lista.
    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
    expect(screen.queryByText('Bruno Souza')).not.toBeInTheDocument()
  })

  // Ordenar por uma coluna de etapa traz quem "precisa de atenção"
  // (pendente) pro topo por padrão — é o caso de uso citado no pedido (o
  // professor ver de cara quem falta avaliar).
  it('sorts by a term column status, pending students first by default', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: '1ª Etapa' }))

    const rows = screen.getAllByRole('row').slice(1) // pula o cabeçalho
    const firstRowName = within(rows[0]).queryByText(/Silva|Souza/)?.textContent
    expect(firstRowName).toBe('Bruno Souza') // pendente, vem primeiro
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

    expect(navigateMock).toHaveBeenCalledWith(
      '/my-classrooms/c-1/avaliacao/preencher?studentIds=s-1',
    )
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

  // Seção 4 do pedido: só o que é Avaliação BNCC em si fica nesta tela —
  // "Diário", "Mapa de crescimento" e "Ficha da turma" saíram (viraram
  // acesso só pelas próprias rotas), mesmo quando o recurso está
  // habilitado para a turma. "Avaliação" e
  // "Selecionar vários" continuam — são ação da própria Avaliação BNCC,
  // não resquício de tela antiga.
  it('shows only the Avaliação BNCC controls — no Diário, Mapa de crescimento or Ficha da turma', async () => {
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

    expect(screen.queryByRole('button', { name: 'Diário' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Mapa de crescimento' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ficha da turma' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Avaliação' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Selecionar vários' })).toBeInTheDocument()
  })

  // Botão de baixar PDF padronizado (seção 2): sempre no topo, ao lado do
  // título — baixa o relatório oficial de todos os alunos da turma de
  // uma vez, sem precisar entrar em "Selecionar vários" primeiro.
  it('downloads the official report of every student in the classroom via the standard "Baixar PDF" button', async () => {
    const reportA = {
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
    const reportB = { ...reportA, student: { id: 's-2', name: 'Bruno Souza' } }
    vi.mocked(assessmentsService.fetchStudentOfficialReport).mockImplementation((studentId) =>
      Promise.resolve(studentId === 's-1' ? reportA : reportB),
    )
    const saveMock = vi.fn()
    vi.mocked(officialReportPdf.buildOfficialReportPdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof officialReportPdf.buildOfficialReportPdf>)

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))

    await waitFor(() => expect(saveMock).toHaveBeenCalled())
    expect(officialReportPdf.buildOfficialReportPdf).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ student: { id: 's-1', name: 'Maria Silva' } }),
        expect.objectContaining({ student: { id: 's-2', name: 'Bruno Souza' } }),
      ]),
      null,
    )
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

    await waitFor(() =>
      expect(saveMock).toHaveBeenCalledWith('relatorio-maria-silva-maternal-ii.pdf'),
    )
    expect(assessmentsService.fetchNetworkLogoDataUrl).not.toHaveBeenCalled()
    // Não passou pela tela de seleção em lote nem pela de relatórios.
    expect(navigateMock).not.toHaveBeenCalled()
  })
})
