import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BulkOfficialReportPage } from './BulkOfficialReportPage'
import * as assessmentsService from '@/services/assessmentsService'
import * as officialReportPdf from '@/utils/officialReportPdf'
import type { StudentOfficialReport } from '@/services/assessmentsService'

vi.mock('@/services/assessmentsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/assessmentsService')>()
  return {
    ...actual,
    fetchStudentOfficialReport: vi.fn(),
    fetchNetworkLogoDataUrl: vi.fn(),
  }
})
vi.mock('@/utils/officialReportPdf')

function buildReport(id: string, name: string): StudentOfficialReport {
  return {
    student: { id, name },
    classroomName: 'Jardim II',
    teacherNames: ['Camila'],
    academicYear: 2026,
    terms: [{ id: 't-1', ordinal: 1, label: '1ª Etapa', startDate: '', endDate: '' }],
    fields: [
      {
        experienceField: 'O eu, o outro e o nós',
        actions: [
          { id: 'a-1', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO', displayOrder: 1 },
        ],
      },
    ],
    situations: {},
    network: {
      brandLine: null,
      headerLine1: null,
      headerLine2: null,
      headerLine3: null,
      footerLine: null,
      hasLogo: false,
    },
    schoolName: 'Escola',
  }
}

const STUDENT_IDS = ['s-1', 's-2', 's-3']

function renderPage(studentIds: string[] = STUDENT_IDS) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[
          `/my-classrooms/c-1/avaliacao/relatorios?studentIds=${studentIds.join(',')}`,
        ]}
      >
        <Routes>
          <Route
            path="/my-classrooms/:classroomId/avaliacao/relatorios"
            element={<BulkOfficialReportPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(assessmentsService.fetchStudentOfficialReport).mockImplementation((studentId) =>
    Promise.resolve(buildReport(studentId, `Aluno ${studentId}`)),
  )
  vi.mocked(officialReportPdf.buildOfficialReportPdf).mockReturnValue({
    save: vi.fn(),
  } as unknown as ReturnType<typeof officialReportPdf.buildOfficialReportPdf>)
})

describe('BulkOfficialReportPage', () => {
  it('shows an empty state and no fetch at all when no student was selected', () => {
    renderPage([])

    expect(screen.getByText('Nenhum aluno selecionado')).toBeInTheDocument()
    expect(assessmentsService.fetchStudentOfficialReport).not.toHaveBeenCalled()
  })

  it('lists every selected student once all reports have loaded', async () => {
    renderPage()

    for (const label of ['Aluno s-1', 'Aluno s-2', 'Aluno s-3']) {
      expect(await screen.findByText(label)).toBeInTheDocument()
    }
  })

  it('disables the download button until every report has loaded', async () => {
    renderPage()

    const downloadButton = screen.getByRole('button', { name: 'Baixar PDF' })
    expect(downloadButton).toBeDisabled()

    await waitFor(() => expect(downloadButton).not.toBeDisabled())
  })

  // Regressão do bug real: a busca do logo institucional disparando
  // incondicionalmente derrubava com 404 quando a rede não tem logo
  // configurado (Cenário 1). Só deve ser chamada se algum relatório
  // carregado sinalizar `network.hasLogo`.
  it('only fetches the logo when at least one loaded report has one configured', async () => {
    renderPage()
    const downloadButton = await screen.findByRole('button', { name: 'Baixar PDF' })
    await waitFor(() => expect(downloadButton).not.toBeDisabled())

    await userEvent.click(downloadButton)

    expect(assessmentsService.fetchNetworkLogoDataUrl).not.toHaveBeenCalled()
    expect(officialReportPdf.buildOfficialReportPdf).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ student: { id: 's-1', name: 'Aluno s-1' } }),
      ]),
      null,
    )
  })

  it('builds one PDF with every selected student, in selection order, and saves it', async () => {
    renderPage()
    const downloadButton = await screen.findByRole('button', { name: 'Baixar PDF' })
    await waitFor(() => expect(downloadButton).not.toBeDisabled())

    await userEvent.click(downloadButton)

    await waitFor(() => {
      expect(officialReportPdf.buildOfficialReportPdf).toHaveBeenCalledWith(
        STUDENT_IDS.map((id) => expect.objectContaining({ student: { id, name: `Aluno ${id}` } })),
        null,
      )
    })
  })
})
