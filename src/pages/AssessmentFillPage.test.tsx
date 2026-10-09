import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AssessmentFillPage } from './AssessmentFillPage'
import * as assessmentsService from '@/services/assessmentsService'
import * as myClassroomsService from '@/services/myClassroomsService'
import { useAuth } from '@/hooks/useAuth'
import type { AcademicTerm, ClassroomAssessmentMatrix } from '@/services/assessmentsService'

vi.mock('@/services/assessmentsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/assessmentsService')>()
  return {
    ...actual,
    listAcademicTerms: vi.fn(),
    fetchClassroomMatrix: vi.fn(),
    saveAssessmentEntries: vi.fn(),
  }
})
vi.mock('@/services/myClassroomsService')
vi.mock('@/hooks/useAuth')

const CLASSROOM = {
  id: 'c-1',
  name: 'Jardim II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: false,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

const TERM: AcademicTerm = {
  id: 't-1',
  ordinal: 1,
  label: '1ª Etapa',
  startDate: '2026-02-01',
  endDate: '2026-05-01',
}

const MATRIX: ClassroomAssessmentMatrix = {
  classroomId: 'c-1',
  classroomName: 'Jardim II',
  termId: 't-1',
  students: [
    { id: 's-1', name: 'Ana' },
    { id: 's-2', name: 'Bruno' },
  ],
  fields: [
    {
      experienceField: 'O eu, o outro e o nós',
      actions: [
        { id: 'a-1', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 1', displayOrder: 1 },
        { id: 'a-2', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 2', displayOrder: 2 },
      ],
    },
  ],
  situations: {},
}

function renderPage(
  initialPath = '/my-classrooms/c-1/avaliacao/preencher',
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/my-classrooms/:classroomId/avaliacao/preencher" element={<AssessmentFillPage />} />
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
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([])
  vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([TERM])
  vi.mocked(assessmentsService.fetchClassroomMatrix).mockResolvedValue(MATRIX)
})

describe('AssessmentFillPage', () => {
  // Vindo do card do aluno na turma (?studentId=s-2): já abre em "Por
  // aluno" com ELE selecionado — sem isso, o clique caía sempre no modo
  // "Turma toda" ou no primeiro aluno da lista.
  it('opens focused on that one student, with no way to switch mode or student, when a studentId is passed via URL', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentId=s-2')

    await screen.findByText('AÇÃO 1')
    // O nome aparece no título — sem o seletor visível, é o único jeito de
    // saber de quem é a avaliação.
    expect(screen.getByRole('heading', { name: 'Avaliação de Bruno' })).toBeInTheDocument()
    // Nem a troca de modo (Turma toda / Por aluno) nem a troca de aluno
    // podem aparecer — a tela é só a avaliação DESSE aluno.
    expect(screen.queryByRole('tab', { name: 'Turma toda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Por aluno' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Aluno' })).not.toBeInTheDocument()
    // A etapa continua disponível.
    expect(screen.getByRole('combobox', { name: 'Etapa' })).toBeInTheDocument()
  })

  // Vindo de uma célula de etapa na tabela da turma (?termId=t-2): abre já
  // naquela etapa — sem isso, o professor precisava trocar de etapa de novo
  // manualmente depois de clicar na célula.
  it('opens on the preselected term when a termId is passed via URL', async () => {
    const secondTerm: AcademicTerm = {
      id: 't-2',
      ordinal: 2,
      label: '2ª Etapa',
      startDate: '2026-05-02',
      endDate: '2026-08-01',
    }
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([TERM, secondTerm])
    vi.mocked(assessmentsService.fetchClassroomMatrix).mockImplementation((_classroomId, termId) =>
      Promise.resolve({ ...MATRIX, termId }),
    )

    renderPage('/my-classrooms/c-1/avaliacao/preencher?termId=t-2')

    await screen.findByText('AÇÃO 1')
    expect(screen.getByRole('combobox', { name: 'Etapa' })).toHaveValue('t-2')
  })

  // Um termId inválido (etapa removida, ou link velho) não pode travar a
  // tela numa etapa que não existe — mesma disciplina já aplicada ao
  // studentId pré-selecionado.
  it('falls back to the first term when the preselected termId does not exist', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?termId=does-not-exist')

    await screen.findByText('AÇÃO 1')
    expect(screen.getByRole('combobox', { name: 'Etapa' })).toHaveValue('t-1')
  })

  // Vindo de "Selecionar vários" + "Avaliar selecionados" na turma
  // (?studentIds=s-1,s-2): modo de lote — sem tabs, sem seletor de aluno, e
  // sem o botão de gerar PDF (que só faz sentido pra 1 aluno).
  it('opens in batch mode, with no way to switch mode or student, when studentIds is passed via URL', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentIds=s-1,s-2')

    await screen.findByText('AÇÃO 1')
    expect(
      screen.getByRole('heading', { name: 'Avaliação em lote — 2 aluno(s)' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Ana, Bruno/)).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Turma toda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Por aluno' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Aluno' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gerar relatório em PDF' })).not.toBeInTheDocument()
  })

  // O ponto central do modo de lote: marcar UMA situação por ação e ela
  // vira um lançamento por aluno selecionado ao salvar — não pede pra
  // escolher o tipo de registro de novo, e não cai no formulário genérico.
  it('applies the marked situation to every selected student when saving in batch mode', async () => {
    vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([
      { id: 'e-1' },
      { id: 'e-2' },
    ])

    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentIds=s-1,s-2')
    await screen.findByText('AÇÃO 1')

    const cellGroup = screen.getByRole('group', { name: 'AÇÃO 1' })
    await userEvent.click(within(cellGroup).getByRole('button', { name: 'C' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await screen.findByText('2 lançamento(s) salvo(s) para 2 aluno(s).')
    expect(assessmentsService.saveAssessmentEntries).toHaveBeenCalledWith('c-1', {
      termId: 't-1',
      entries: [
        { studentId: 's-1', actionId: 'a-1', situation: 'C' },
        { studentId: 's-2', actionId: 'a-1', situation: 'C' },
      ],
    })
  })

  // Antes, uma turma sem nenhuma etapa cadastrada (ciclo recém-criado, ou
  // ano letivo sem configurar ainda) deixava a tela em branco, repetindo a
  // mesma consulta falha a cada visita, sem explicar o motivo — exatamente
  // o sintoma do bug real reportado (várias requisições falhando sem
  // mensagem nenhuma pro professor).
  it('shows a clear empty state when the classroom academic year has no terms yet', async () => {
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([])

    renderPage()

    expect(
      await screen.findByText('Nenhuma etapa cadastrada para este ciclo letivo'),
    ).toBeInTheDocument()
    expect(assessmentsService.fetchClassroomMatrix).not.toHaveBeenCalled()
  })

  it('resolves terms from the classroom academic year, never a server-guessed "current" cycle', async () => {
    renderPage()

    await screen.findByText('AÇÃO 1')
    expect(assessmentsService.listAcademicTerms).toHaveBeenCalledWith('ay-1')
  })

  it('shows the normal mode tabs when there is no preselected student', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher')

    expect(await screen.findByRole('tab', { name: 'Turma toda' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Por aluno' })).toBeInTheDocument()
  })

  // Sem isso, quem preenche pela primeira vez não sabe o que C/PC/NC
  // significam — pedido explícito do usuário.
  it('shows a legend explaining what each situation code means', async () => {
    renderPage()

    expect(await screen.findByText('Consolidado')).toBeInTheDocument()
    expect(screen.getByText('Parcialmente Consolidado')).toBeInTheDocument()
    expect(screen.getByText('Não Consolidado')).toBeInTheDocument()
  })

  it('alternates row background so adjacent actions are visually separated', async () => {
    renderPage()

    const firstAction = await screen.findByText('AÇÃO 1')
    const secondAction = await screen.findByText('AÇÃO 2')
    const firstRow = firstAction.closest('tr')
    const secondRow = secondAction.closest('tr')

    expect(firstRow).not.toBeNull()
    expect(secondRow).not.toBeNull()
    expect(firstRow?.className).not.toEqual(secondRow?.className)
  })

  // Regressão real: o professor preenchia e salvava a avaliação, mas o
  // relatório oficial (tela separada) continuava mostrando o retrato de
  // ANTES do preenchimento — porque salvar aqui só atualizava o próprio
  // grid, nunca avisava a query do relatório (['official-report',
  // studentId]) de que os dados mudaram.
  it('invalidates the official report cache of every affected student after saving', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    // Simula o relatório já ter sido aberto antes (mesmo que só pra ver o
    // formato) — fica em cache um retrato sem nenhuma situação marcada.
    queryClient.setQueryData(['official-report', 's-1'], { situations: {} })
    vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([
      { id: 'entry-1' },
    ])

    renderPage('/my-classrooms/c-1/avaliacao/preencher', queryClient)
    await screen.findByText('AÇÃO 1')

    const cellGroup = screen.getByRole('group', { name: 'Ana — AÇÃO 1' })
    await userEvent.click(within(cellGroup).getByRole('button', { name: 'C' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await screen.findByText('1 lançamento(s) salvo(s).')

    // O que importa não é COMO foi invalidado, é que qualquer tela que
    // dependa de ['official-report', 's-1'] saiba que precisa buscar de
    // novo — exatamente o que faltava antes da correção.
    expect(queryClient.getQueryState(['official-report', 's-1'])?.isInvalidated).toBe(
      true,
    )
  })
})
