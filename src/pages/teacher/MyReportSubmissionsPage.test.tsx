import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { MyReportSubmissionsPage } from './MyReportSubmissionsPage'
import * as myReportSubmissionsService from '@/services/myReportSubmissionsService'
import * as myClassroomsService from '@/services/myClassroomsService'
import type { MyReportSubmission } from '@/services/myReportSubmissionsService'
import type { ReportSubmissionType } from '@/services/reportSubmissionsService'

vi.mock('@/services/myReportSubmissionsService')
vi.mock('@/services/myClassroomsService')

function makeSubmission(overrides: Partial<MyReportSubmission> = {}): MyReportSubmission {
  return {
    id: 'sub-1',
    schoolId: 'school-1',
    reportCycleId: 'cycle-1',
    teacherId: 'teacher-1',
    classroomId: 'classroom-1',
    type: 'frequencia',
    status: 'pending',
    fileName: null,
    fileSize: null,
    teacherNotes: null,
    submittedAt: null,
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    returnReason: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    reportCycleTitle: '1º Bimestre',
    // Prazo distante: com uma data próxima o cartão passaria a "Atrasado" quando ela chegasse.
    reportCycleDueDate: '2099-12-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeCycleSubmissions(
  overrides: Partial<MyReportSubmission> = {},
): MyReportSubmission[] {
  const types: ReportSubmissionType[] = ['frequencia', 'avaliacao', 'conteudo']
  return types.map((type) => makeSubmission({ id: `sub-${type}`, type, ...overrides }))
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <MyReportSubmissionsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.useRealTimers()
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [
      {
        id: 'classroom-1',
        name: 'Jardim II',
        academicYearId: 'ay-1',
        schoolId: 'school-1',
        dailyLogEnabled: false,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'classroom-2',
        name: 'Jardim I',
        academicYearId: 'ay-1',
        schoolId: 'school-1',
        dailyLogEnabled: false,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 2 },
  })
})

describe('MyReportSubmissionsPage', () => {
  it('with a single turma, skips straight to the etapa cards showing the 3-block panorama', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: makeCycleSubmissions(),
      meta: { page: 1, pageSize: 100, total: 3 },
    })

    renderPage()

    expect(await screen.findByText('Jardim II — escolha a etapa')).toBeInTheDocument()
    expect(screen.getByText('1º Bimestre')).toBeInTheDocument()
    expect(screen.getByText('Frequência: Pendente')).toBeInTheDocument()
    expect(screen.getByText('Avaliação: Pendente')).toBeInTheDocument()
    expect(screen.getByText('Conteúdo: Pendente')).toBeInTheDocument()
    expect(screen.queryByText('Turmas')).not.toBeInTheDocument()
  })

  it('with more than one turma with deliveries, shows turma cards first, grouped correctly', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [
        ...makeCycleSubmissions({ classroomId: 'classroom-1' }),
        ...makeCycleSubmissions({
          classroomId: 'classroom-2',
          reportCycleId: 'cycle-2',
          reportCycleTitle: '2º Bimestre',
        }),
      ],
      meta: { page: 1, pageSize: 100, total: 6 },
    })

    renderPage()

    expect(await screen.findByText('Escolha a turma')).toBeInTheDocument()
    expect(screen.getByText('Jardim I')).toBeInTheDocument()
    expect(screen.getByText('Jardim II')).toBeInTheDocument()
    expect(screen.queryByText('1º Bimestre')).not.toBeInTheDocument()

    await userEvent.click(screen.getByText('Jardim II'))

    expect(await screen.findByText('Jardim II — escolha a etapa')).toBeInTheDocument()
    expect(screen.getByText('1º Bimestre')).toBeInTheDocument()
    expect(screen.queryByText('2º Bimestre')).not.toBeInTheDocument()

    await userEvent.click(screen.getByText('Turmas'))
    expect(await screen.findByText('Escolha a turma')).toBeInTheDocument()
  })

  it('opens the 3 delivery blocks only after choosing the etapa', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: makeCycleSubmissions(),
      meta: { page: 1, pageSize: 100, total: 3 },
    })

    renderPage()
    await screen.findByText('1º Bimestre')
    expect(screen.queryByRole('button', { name: 'Enviar relatório' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByText('1º Bimestre'))

    expect(await screen.findAllByRole('button', { name: 'Enviar relatório' })).toHaveLength(3)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('1º Bimestre')

    await userEvent.click(screen.getByText('Etapas'))
    expect(await screen.findByText('Jardim II — escolha a etapa')).toBeInTheDocument()
  })

  it('shows the return reason on the affected block and lets the teacher upload a replacement file to it', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [
        makeSubmission({
          id: 'sub-frequencia',
          type: 'frequencia',
          status: 'returned',
          returnReason: 'Faltou assinatura da coordenação.',
        }),
        makeSubmission({ id: 'sub-avaliacao', type: 'avaliacao' }),
        makeSubmission({ id: 'sub-conteudo', type: 'conteudo' }),
      ],
      meta: { page: 1, pageSize: 100, total: 3 },
    })
    vi.mocked(myReportSubmissionsService.uploadMyReportSubmissionFile).mockResolvedValue(
      makeSubmission({ status: 'submitted', fileName: 'relatorio-v2.pdf' }),
    )

    renderPage()
    await userEvent.click(await screen.findByText('1º Bimestre'))

    expect(await screen.findByText('Faltou assinatura da coordenação.')).toBeInTheDocument()

    const file = new File(['conteudo'], 'relatorio-v2.pdf', { type: 'application/pdf' })
    const input = screen.getByLabelText('Enviar arquivo de Frequência')
    await userEvent.upload(input, file)

    expect(myReportSubmissionsService.uploadMyReportSubmissionFile).toHaveBeenCalledWith(
      'sub-frequencia',
      file,
      undefined,
    )
  })

  it('sends the typed observation along with the file, for the specific block', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: makeCycleSubmissions(),
      meta: { page: 1, pageSize: 100, total: 3 },
    })
    vi.mocked(myReportSubmissionsService.uploadMyReportSubmissionFile).mockResolvedValue(
      makeSubmission({ status: 'submitted', fileName: 'relatorio.pdf' }),
    )

    renderPage()
    await userEvent.click(await screen.findByText('1º Bimestre'))

    const notesField = screen.getAllByLabelText('Observação para quem revisa (opcional)')[1]
    await userEvent.type(notesField, 'Atraso justificado por licença médica.')

    const file = new File(['conteudo'], 'relatorio.pdf', { type: 'application/pdf' })
    const input = screen.getByLabelText('Enviar arquivo de Avaliação')
    await userEvent.upload(input, file)

    expect(myReportSubmissionsService.uploadMyReportSubmissionFile).toHaveBeenCalledWith(
      'sub-avaliacao',
      file,
      'Atraso justificado por licença médica.',
    )
  })

  it('does not offer an upload action for a block once it is approved', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: makeCycleSubmissions({ status: 'approved', fileName: 'relatorio.pdf' }),
      meta: { page: 1, pageSize: 100, total: 3 },
    })

    renderPage()
    await userEvent.click(await screen.findByText('1º Bimestre'))

    expect(await screen.findAllByText('relatorio.pdf')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: /Enviar/ })).not.toBeInTheDocument()
  })

  it('shows an empty state when there is nothing to deliver yet', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderPage()

    expect(await screen.findByText('Nenhum relatório para entregar')).toBeInTheDocument()
  })

  it('keeps a block pending on the whole due day, even at night in the school time zone', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 22h de 01/12 em Brasília, já 02/12 em UTC.
    vi.setSystemTime(new Date('2026-12-02T01:00:00.000Z'))
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: makeCycleSubmissions({ reportCycleDueDate: '2026-12-01T00:00:00.000Z' }),
      meta: { page: 1, pageSize: 100, total: 3 },
    })

    renderPage()

    expect(await screen.findByText('Frequência: Pendente')).toBeInTheDocument()
    expect(screen.queryByText('Frequência: Atrasado')).not.toBeInTheDocument()
  })

  it('flags a still-pending block as "Atrasado" already on the etapa card panorama', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: makeCycleSubmissions({ reportCycleDueDate: '2020-01-01T00:00:00.000Z' }),
      meta: { page: 1, pageSize: 100, total: 3 },
    })

    renderPage()

    expect(await screen.findByText('Frequência: Atrasado')).toBeInTheDocument()
    expect(screen.queryByText('Frequência: Pendente')).not.toBeInTheDocument()
  })
})
