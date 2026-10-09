import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AttendancePage } from './AttendancePage'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as attendanceService from '@/services/attendanceService'
import * as classroomsService from '@/services/classroomsService'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as teachersService from '@/services/teachersService'
import * as enrollmentsService from '@/services/enrollmentsService'
import * as studentsService from '@/services/studentsService'
import * as educationNetworkService from '@/services/educationNetworkService'
import * as assessmentsService from '@/services/assessmentsService'
import * as attendancePdf from '@/utils/attendancePdf'
import * as annualAttendancePdf from '@/utils/annualAttendancePdf'
import { useAuth } from '@/hooks/useAuth'
import type { Student } from '@/services/studentsService'

vi.mock('@/services/myClassroomsService')
vi.mock('@/services/attendanceService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/teacherAssignmentsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/enrollmentsService')
vi.mock('@/services/studentsService')
vi.mock('@/services/educationNetworkService')
vi.mock('@/services/assessmentsService')
vi.mock('@/utils/attendancePdf')
vi.mock('@/utils/annualAttendancePdf')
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

const STUDENT_B: Student = {
  id: 's-2',
  name: 'João Souza',
  dateOfBirth: '2019-08-20',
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
        <MemoryRouter initialEntries={['/my-classrooms/c-1/frequencia']}>
          <Routes>
            <Route path="/my-classrooms/:classroomId/frequencia" element={<AttendancePage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

function renderAsCoordinator() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/turmas/c-1/frequencia']}>
          <Routes>
            <Route path="/turmas/:classroomId/frequencia" element={<AttendancePage />} />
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
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([STUDENT_A, STUDENT_B])
  vi.mocked(attendanceService.getDailyAttendance).mockResolvedValue({
    classroomId: 'c-1',
    date: '2026-01-01',
    confirmedAt: null,
    activeStudentIds: [STUDENT_A.id, STUDENT_B.id],
    records: [],
    schoolDay: { isSchoolDay: true, kind: 'school', event: null },
  })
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

describe('AttendancePage', () => {
  // Item 4 do pedido de ajustes: ninguém vem marcado como presente por
  // padrão — fácil esquecer uma falta real quando tudo já vem resolvido.
  it('starts with no student marked and saving disabled until someone is marked', async () => {
    renderPage()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('João Souza')).toBeInTheDocument()
    expect(screen.getByText(/0 de 2 alunos marcados/)).toBeInTheDocument()
    expect(screen.getByText('· faltam 2')).toBeInTheDocument()
    expect(screen.getByText('Chamada: ainda não salva')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByRole('button', { name: 'Marcar Maria Silva como falta' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /Salvar chamada/ })).toBeDisabled()
  })

  // Decisão 1 confirmada: nada salva sozinho, só o botão explícito.
  it('marks a student as falta and saves the whole day at once via the explicit button', async () => {
    vi.mocked(attendanceService.saveDailyAttendance).mockResolvedValue({
      classroomId: 'c-1',
      date: '2026-01-01',
      confirmedAt: '2026-01-01T14:32:00.000Z',
      activeStudentIds: [STUDENT_A.id, STUDENT_B.id],
      records: [],
      schoolDay: { isSchoolDay: true, kind: 'school', event: null },
    })

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar Maria Silva como falta' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar João Souza como presente' }),
    )

    expect(screen.getByText(/2 de 2 alunos marcados · 1 presente\(s\)/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Salvar chamada/ }))

    expect(attendanceService.saveDailyAttendance).toHaveBeenCalledWith(
      expect.objectContaining({
        classroomId: 'c-1',
        items: expect.arrayContaining([
          expect.objectContaining({ studentId: STUDENT_A.id, status: 'absent_justified' }),
          expect.objectContaining({ studentId: STUDENT_B.id, status: 'present' }),
        ]),
      }),
    )
  });

  // Presente/Falta são mutuamente exclusivos na mesma linha da tabela — só
  // a marcação ativa aparece; a Justificativa só existe pra quem está em
  // falta.
  it('marking falta clears the presente mark and reveals justification only for that row', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    )
    expect(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByRole('button', { name: 'Marcar Maria Silva como falta' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.queryByLabelText('Justificativa da falta de Maria Silva'),
    ).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar Maria Silva como falta' }),
    )

    expect(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByRole('button', { name: 'Marcar Maria Silva como falta' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByLabelText('Justificativa da falta de Maria Silva'),
    ).toBeInTheDocument()
    // João continua presente, sem campo de justificativa — a mudança é só
    // na linha da Maria.
    expect(
      screen.queryByLabelText('Justificativa da falta de João Souza'),
    ).not.toBeInTheDocument()
  })

  // Seção 4 do pedido: busca por nome na Chamada do dia — só afeta o que
  // é mostrado, nunca o que "Salvar chamada" envia (a turma inteira).
  it('filters the daily roster by student name without changing what gets saved', async () => {
    vi.mocked(attendanceService.saveDailyAttendance).mockResolvedValue({
      classroomId: 'c-1',
      date: '2026-01-01',
      confirmedAt: '2026-01-01T14:32:00.000Z',
      activeStudentIds: [STUDENT_A.id, STUDENT_B.id],
      records: [],
      schoolDay: { isSchoolDay: true, kind: 'school', event: null },
    })

    renderPage()
    await screen.findByText('Maria Silva')
    expect(screen.getByText('João Souza')).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar João Souza como presente' }),
    )

    await userEvent.type(screen.getByLabelText('Buscar aluno'), 'Maria')

    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
    expect(screen.queryByText('João Souza')).not.toBeInTheDocument()

    // Mesmo filtrada pra só Maria na tela, salvar continua mandando os 2.
    await userEvent.click(screen.getByRole('button', { name: /Salvar chamada/ }))
    expect(attendanceService.saveDailyAttendance).toHaveBeenCalledWith(
      expect.objectContaining({
        items: expect.arrayContaining([
          expect.objectContaining({ studentId: STUDENT_A.id }),
          expect.objectContaining({ studentId: STUDENT_B.id }),
        ]),
      }),
    )
  })

  // Seção 5 do pedido: paginação padrão (mesmo componente de Turmas) no
  // rodapé da tabela.
  it('shows the standard pagination footer under the daily roster table', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(screen.getByText('2 aluno(s)')).toBeInTheDocument()
    expect(screen.getByLabelText('Linhas por página')).toBeInTheDocument()
  })

  it('switches to the monthly grid and renders the attendance summary', async () => {
    vi.mocked(attendanceService.getMonthlyAttendance).mockResolvedValue({
      from: '2026-01-01',
      to: '2026-01-31',
      records: [],
      days: [],
    })

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Mês inteiro' }))

    expect(await screen.findByText('Aluno')).toBeInTheDocument()
    expect(attendanceService.getMonthlyAttendance).toHaveBeenCalled()
  })

  // Seção 3 do pedido: o botão de baixar PDF fica sempre visível, mesmo
  // em "Chamada do dia" — nunca some ao trocar de visão.
  it('keeps the download button visible on "Chamada do dia", before ever opening "Mês inteiro"', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(screen.getByRole('button', { name: 'Baixar PDF' })).toBeInTheDocument()
  })

  // O botão funciona mesmo sem nunca ter aberto "Mês inteiro" — a consulta
  // mensal só é `enabled` naquela visão, então o clique precisa buscar os
  // dados na hora (refetch), não depender de já estarem em cache.
  it('downloads the PDF from "Chamada do dia" directly, fetching the month on demand', async () => {
    vi.mocked(attendanceService.getMonthlyAttendance).mockResolvedValue({
      from: '2026-01-01',
      to: '2026-01-31',
      records: [],
      days: [],
    })
    const saveMock = vi.fn()
    vi.mocked(attendancePdf.buildAttendancePdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof attendancePdf.buildAttendancePdf>)

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }))

    await vi.waitFor(() => expect(saveMock).toHaveBeenCalled())
    expect(attendanceService.getMonthlyAttendance).toHaveBeenCalled()
  })

  // PDF da grade mensal (seção 3) — reaproveita o mesmo componente de
  // cabeçalho/rodapé institucional do relatório oficial (utils/pdfDocument.ts).
  it('downloads the monthly attendance grid as a PDF using the shared institutional header', async () => {
    vi.mocked(attendanceService.getMonthlyAttendance).mockResolvedValue({
      from: '2026-01-01',
      to: '2026-01-31',
      records: [],
      days: [],
    })
    const saveMock = vi.fn()
    vi.mocked(attendancePdf.buildAttendancePdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof attendancePdf.buildAttendancePdf>)

    renderPage()
    await screen.findByText('Maria Silva')
    await userEvent.click(screen.getByRole('button', { name: 'Mês inteiro' }))
    await screen.findByText('Aluno')

    await userEvent.click(screen.getByRole('button', { name: 'Baixar mês inteiro' }))

    await vi.waitFor(() => expect(saveMock).toHaveBeenCalled())
    expect(attendancePdf.buildAttendancePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        classroomName: 'Maternal II',
        students: expect.arrayContaining([
          expect.objectContaining({ id: STUDENT_A.id, name: 'Maria Silva' }),
        ]),
      }),
      null,
    )
    expect(assessmentsService.fetchNetworkLogoDataUrl).not.toHaveBeenCalled()
  })

  // Item 4 do pedido de ajustes: PDF "Controle de frequência anual" —
  // separado do PDF mensal, cobre o ano letivo inteiro classificado por
  // etapa (mesma fonte que a Avaliação BNCC usa).
  it('downloads the annual attendance control PDF, fetching every month spanned by the terms', async () => {
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([
      { id: 'term-1', ordinal: 1, label: '1ª Etapa', startDate: '2026-02-01', endDate: '2026-02-28' },
      { id: 'term-2', ordinal: 2, label: '2ª Etapa', startDate: '2026-03-01', endDate: '2026-03-31' },
    ])
    vi.mocked(attendanceService.getMonthlyAttendance).mockResolvedValue({
      from: '2026-02-01',
      to: '2026-02-28',
      records: [],
      days: [],
    })
    const saveMock = vi.fn()
    vi.mocked(annualAttendancePdf.buildAnnualAttendancePdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof annualAttendancePdf.buildAnnualAttendancePdf>)

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Controle de frequência anual' }))

    await vi.waitFor(() => expect(saveMock).toHaveBeenCalled())
    expect(attendanceService.getMonthlyAttendance).toHaveBeenCalledWith('c-1', 2026, 2)
    expect(attendanceService.getMonthlyAttendance).toHaveBeenCalledWith('c-1', 2026, 3)
    expect(annualAttendancePdf.buildAnnualAttendancePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        classroomName: 'Maternal II',
        terms: [
          { id: 'term-1', label: '1ª Etapa', startDate: '2026-02-01', endDate: '2026-02-28' },
          { id: 'term-2', label: '2ª Etapa', startDate: '2026-03-01', endDate: '2026-03-31' },
        ],
      }),
      null,
    )
  })

  it('warns instead of downloading when the academic year has no terms yet', async () => {
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([])

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Controle de frequência anual' }))

    expect(
      await screen.findByText('Nenhuma etapa cadastrada para este ciclo letivo ainda.'),
    ).toBeInTheDocument()
    expect(annualAttendancePdf.buildAnnualAttendancePdf).not.toHaveBeenCalled()
  })

  // Decisão do usuário: dia não letivo fica em destaque, mas o Professor
  // pode registrar a chamada mesmo assim (o backend não bloqueia mais).
  it('warns about a closed day from the school calendar but still allows registering', async () => {
    vi.mocked(attendanceService.getDailyAttendance).mockResolvedValue({
      classroomId: 'c-1',
      date: '2026-01-01',
      confirmedAt: null,
      activeStudentIds: [STUDENT_A.id, STUDENT_B.id],
      records: [],
      schoolDay: {
        isSchoolDay: false,
        kind: 'non_instructional',
        event: { title: 'Recesso', category: 'recess' },
      },
    })

    renderPage()
    await screen.findByText('Maria Silva')

    expect(
      screen.getByText(/no calendário da escola como "Recesso".*Você pode registrar/),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    )
    expect(screen.getByRole('button', { name: /Salvar chamada/ })).toBeEnabled()
  })

  it('shows no notice on a regular open school day', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    expect(screen.queryByText(/normalmente não há aula/)).not.toBeInTheDocument()
  })

  // Decisão do usuário: chamada parcial pode ser salva — só os marcados vão
  // pro servidor, e o aviso deixa claro que ficou incompleta.
  it('saves only the marked students and warns that the chamada is incomplete', async () => {
    vi.mocked(attendanceService.saveDailyAttendance).mockResolvedValue({
      classroomId: 'c-1',
      date: '2026-01-01',
      confirmedAt: '2026-01-01T14:32:00.000Z',
      activeStudentIds: [STUDENT_A.id, STUDENT_B.id],
      records: [],
      schoolDay: { isSchoolDay: true, kind: 'school', event: null },
    })

    renderPage()
    await screen.findByText('Maria Silva')
    await userEvent.click(
      screen.getByRole('button', { name: 'Marcar Maria Silva como presente' }),
    )
    await userEvent.click(screen.getByRole('button', { name: /Salvar chamada/ }))

    expect(attendanceService.saveDailyAttendance).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [expect.objectContaining({ studentId: STUDENT_A.id, status: 'present' })],
      }),
    )
    expect(
      await screen.findByText('Chamada salva — faltam 1 aluno(s) sem marcação.'),
    ).toBeInTheDocument()
  })

  // Item 5 do pedido: o seletor de dias mostra o que o backend classificou
  // (feriado, fim de semana, sábado letivo, chamada incompleta/pendente).
  it('opens a month picker with holiday and incomplete-chamada feedback, and jumps to the chosen day', async () => {
    const today = new Date()
    const year = today.getFullYear()
    const month = today.getMonth() + 1
    const pad = (value: number) => String(value).padStart(2, '0')
    vi.mocked(attendanceService.getMonthlyAttendance).mockResolvedValue({
      from: `${year}-${pad(month)}-01`,
      to: `${year}-${pad(month)}-02`,
      records: [],
      days: [
        {
          date: `${year}-${pad(month)}-01`,
          isSchoolDay: false,
          kind: 'non_instructional',
          event: { title: 'Dia de Finados', category: 'national_holiday' },
          attendanceStatus: null,
        },
        {
          date: `${year}-${pad(month)}-02`,
          isSchoolDay: true,
          kind: 'school',
          event: null,
          attendanceStatus: 'partial',
        },
      ],
    })

    renderPage()
    await screen.findByText('Maria Silva')
    await userEvent.click(screen.getByRole('button', { name: 'Escolher dia no calendário' }))

    expect(
      await screen.findByRole('button', { name: /^1 de .* — Dia de Finados$/ }),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: /^2 de .* — chamada incompleta$/ }),
    )

    await vi.waitFor(() =>
      expect(attendanceService.getDailyAttendance).toHaveBeenLastCalledWith(
        'c-1',
        `${year}-${pad(month)}-02`,
      ),
    )
  })

  // Seção 7 da especificação: Coordenador vê a mesma tela, sem nenhum
  // controle de edição (nem marcar falta, nem "sem aula", nem salvar).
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
      data: [STUDENT_A, STUDENT_B].map((student, index) => ({
        id: `enr-${index}`,
        studentId: student.id,
        classroomId: 'c-1',
        schoolId: 'school-1',
        startDate: '2026-01-01',
        endDate: null,
        status: 'active' as const,
        createdAt: '2026-01-01T00:00:00.000Z',
      })),
      meta: { page: 1, pageSize: 100, total: 2 },
    })
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [STUDENT_A, STUDENT_B],
      meta: { page: 1, pageSize: 100, total: 2 },
    })

    renderAsCoordinator()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /como falta/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Salvar chamada/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sem aula/ })).not.toBeInTheDocument()
  })
})

describe('AttendancePage — legenda', () => {
  // Item 2 do pedido: legenda com amostra visual de cada item e contraste
  // legível, nunca só texto corrido em cinza claro.
  it('shows a legend with visual samples for symbols, day types and chamada status', async () => {
    vi.mocked(attendanceService.getMonthlyAttendance).mockResolvedValue({
      from: '2026-01-01',
      to: '2026-01-31',
      records: [],
      days: [],
    })

    renderPage()
    await screen.findByText('Maria Silva')
    await userEvent.click(screen.getByRole('button', { name: 'Mês inteiro' }))

    const legend = await screen.findByLabelText('Legenda da frequência')
    for (const label of [
      'Presente',
      'Falta',
      'Feriado nacional',
      'Férias escolares',
      'Sábado letivo',
      'Fim de semana',
      'Chamada incompleta',
      'Chamada pendente',
    ]) {
      expect(within(legend).getByText(label)).toBeInTheDocument()
    }
    expect(legend.className).not.toContain('text-slate-muted')
  })
})
