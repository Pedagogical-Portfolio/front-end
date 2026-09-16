import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { MyReportSubmissionsPage } from './MyReportSubmissionsPage'
import * as myReportSubmissionsService from '@/services/myReportSubmissionsService'
import * as myClassroomsService from '@/services/myClassroomsService'
import type { MyReportSubmission } from '@/services/myReportSubmissionsService'

vi.mock('@/services/myReportSubmissionsService')
vi.mock('@/services/myClassroomsService')

function makeSubmission(overrides: Partial<MyReportSubmission> = {}): MyReportSubmission {
  return {
    id: 'sub-1',
    schoolId: 'school-1',
    reportCycleId: 'cycle-1',
    teacherId: 'teacher-1',
    classroomId: 'classroom-1',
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
    reportCycleDueDate: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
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
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('MyReportSubmissionsPage', () => {
  it('lists each submission with its cycle, classroom and status', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [makeSubmission()],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('1º Bimestre')).toBeInTheDocument()
    expect(screen.getByText('Jardim II')).toBeInTheDocument()
    expect(screen.getByText('Pendente')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar relatório' })).toBeInTheDocument()
  })

  it('shows the return reason and lets the teacher upload a replacement file', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [
        makeSubmission({
          status: 'returned',
          returnReason: 'Faltou assinatura da coordenação.',
        }),
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(myReportSubmissionsService.uploadMyReportSubmissionFile).mockResolvedValue(
      makeSubmission({ status: 'submitted', fileName: 'relatorio-v2.pdf' }),
    )

    renderPage()

    expect(await screen.findByText('Faltou assinatura da coordenação.')).toBeInTheDocument()

    const file = new File(['conteudo'], 'relatorio-v2.pdf', { type: 'application/pdf' })
    const input = screen.getByLabelText('Enviar arquivo para 1º Bimestre')
    await userEvent.upload(input, file)

    expect(myReportSubmissionsService.uploadMyReportSubmissionFile).toHaveBeenCalledWith(
      'sub-1',
      file,
      undefined,
    )
  })

  it('sends the typed observation along with the file', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [makeSubmission()],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(myReportSubmissionsService.uploadMyReportSubmissionFile).mockResolvedValue(
      makeSubmission({ status: 'submitted', fileName: 'relatorio.pdf' }),
    )

    renderPage()

    const notesField = await screen.findByLabelText('Observação para quem revisa (opcional)')
    await userEvent.type(notesField, 'Atraso justificado por licença médica.')

    const file = new File(['conteudo'], 'relatorio.pdf', { type: 'application/pdf' })
    const input = screen.getByLabelText('Enviar arquivo para 1º Bimestre')
    await userEvent.upload(input, file)

    expect(myReportSubmissionsService.uploadMyReportSubmissionFile).toHaveBeenCalledWith(
      'sub-1',
      file,
      'Atraso justificado por licença médica.',
    )
  })

  it('does not offer an upload action once the submission is approved', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [makeSubmission({ status: 'approved', fileName: 'relatorio.pdf' })],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Aprovado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Enviar/ })).not.toBeInTheDocument()
    expect(screen.getByText('relatorio.pdf')).toBeInTheDocument()
  })

  it('shows an empty state when there is nothing to deliver yet', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderPage()

    expect(await screen.findByText('Nenhum relatório para entregar')).toBeInTheDocument()
  })

  it('flags a still-pending submission as "Atrasado" once its cycle due date has passed', async () => {
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [makeSubmission({ reportCycleDueDate: '2020-01-01T00:00:00.000Z' })],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Atrasado')).toBeInTheDocument()
    expect(screen.queryByText('Pendente')).not.toBeInTheDocument()
  })
})
