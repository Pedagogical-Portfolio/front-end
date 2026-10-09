import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { OfficialReportPage } from './OfficialReportPage'
import * as assessmentsService from '@/services/assessmentsService'
import * as officialReportPdf from '@/utils/officialReportPdf'
import type { StudentOfficialReport } from '@/services/assessmentsService'

vi.mock('@/services/assessmentsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/assessmentsService')>()
  return {
    ...actual,
    fetchStudentOfficialReport: vi.fn(),
    fetchNetworkLogoObjectUrl: vi.fn(),
    fetchNetworkLogoDataUrl: vi.fn(),
  }
})
vi.mock('@/utils/officialReportPdf')

function buildReport(overrides: Partial<StudentOfficialReport> = {}): StudentOfficialReport {
  return {
    student: { id: 's-1', name: 'Maria Silva' },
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
    ...overrides,
  }
}

function renderPage(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  // Duas entradas no histórico, começando na segunda — permite testar
  // "Voltar" de verdade (navigate(-1)) em vez de só verificar que o botão
  // existe. A origem anterior é genuinamente variável no app real (pode
  // ser a avaliação do aluno, o perfil dele no Coordenador, etc.) — por
  // isso um marcador genérico aqui, não uma rota específica.
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={['/origem-anterior', '/avaliacao/s-1/relatorio']}
        initialIndex={1}
      >
        <Routes>
          <Route path="/origem-anterior" element={<p>Tela anterior</p>} />
          <Route path="/avaliacao/:studentId/relatorio" element={<OfficialReportPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('OfficialReportPage', () => {
  it('builds the PDF with jsPDF (not html2canvas) and saves it, without a logo when none is configured', async () => {
    vi.mocked(assessmentsService.fetchStudentOfficialReport).mockResolvedValue(buildReport())
    const saveMock = vi.fn()
    vi.mocked(officialReportPdf.buildOfficialReportPdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof officialReportPdf.buildOfficialReportPdf>)

    renderPage()
    const downloadButton = await screen.findByRole('button', { name: 'Baixar PDF' })
    await waitFor(() => expect(downloadButton).not.toBeDisabled())

    await userEvent.click(downloadButton)

    await waitFor(() => {
      expect(officialReportPdf.buildOfficialReportPdf).toHaveBeenCalledWith(
        [expect.objectContaining({ student: { id: 's-1', name: 'Maria Silva' } })],
        null,
      )
    })
    expect(assessmentsService.fetchNetworkLogoDataUrl).not.toHaveBeenCalled()
    expect(saveMock).toHaveBeenCalledWith('relatorio-maria-silva-jardim-ii.pdf')
  })

  it('fetches the logo as a data URL (not an object URL) before generating, when one is configured', async () => {
    vi.mocked(assessmentsService.fetchStudentOfficialReport).mockResolvedValue(
      buildReport({ network: { ...buildReport().network, hasLogo: true } }),
    )
    vi.mocked(assessmentsService.fetchNetworkLogoObjectUrl).mockResolvedValue('blob:preview')
    vi.mocked(assessmentsService.fetchNetworkLogoDataUrl).mockResolvedValue('data:image/png;base64,xyz')
    vi.mocked(officialReportPdf.buildOfficialReportPdf).mockReturnValue({
      save: vi.fn(),
    } as unknown as ReturnType<typeof officialReportPdf.buildOfficialReportPdf>)

    renderPage()
    const downloadButton = await screen.findByRole('button', { name: 'Baixar PDF' })
    await waitFor(() => expect(downloadButton).not.toBeDisabled())

    await userEvent.click(downloadButton)

    await waitFor(() => {
      expect(officialReportPdf.buildOfficialReportPdf).toHaveBeenCalledWith(
        expect.anything(),
        'data:image/png;base64,xyz',
      )
    })
  })

  // Regressão: a tela só tinha um Breadcrumb de um item só, sem link nem
  // trilha — nenhum jeito de voltar. A origem é genuinamente dinâmica (dá
  // pra chegar aqui de vários lugares), então o botão usa o histórico do
  // navegador em vez de um caminho fixo.
  it('goes back to wherever the user came from when clicking "Voltar"', async () => {
    vi.mocked(assessmentsService.fetchStudentOfficialReport).mockResolvedValue(buildReport())

    renderPage()
    await screen.findByRole('button', { name: 'Baixar PDF' })

    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(await screen.findByText('Tela anterior')).toBeInTheDocument()
  })

  // A causa raiz de "salvei, mas o relatório não mostra" era a query de
  // avaliação (AssessmentFillPage) nunca invalidar o cache do relatório —
  // corrigido e testado lá (AssessmentFillPage.test.tsx). Este teste cobre
  // o lado de cá: quando o cache CHEGA aqui já invalidado, o `isFetching`
  // no botão de baixar impede gerar o PDF durante a janela de
  // stale-while-revalidate, antes da busca nova terminar.
  it('waits for a fresh fetch to finish before allowing download, even with stale cached data present', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    // Simula a visita anterior à tela, antes do professor preencher —
    // fica em cache um relatório sem nenhuma situação marcada.
    queryClient.setQueryData(
      ['official-report', 's-1'],
      buildReport({ situations: {} }),
    )

    // A chamada de rede de verdade (a que aconteceria depois de preencher e
    // salvar) devolve as situações já marcadas.
    vi.mocked(assessmentsService.fetchStudentOfficialReport).mockResolvedValue(
      buildReport({ situations: { 'a-1:t-1': 'C' } }),
    )
    const saveMock = vi.fn()
    vi.mocked(officialReportPdf.buildOfficialReportPdf).mockReturnValue({
      save: saveMock,
    } as unknown as ReturnType<typeof officialReportPdf.buildOfficialReportPdf>)

    renderPage(queryClient)

    // Mesmo com dado em cache, a rede é chamada de novo — é essa chamada
    // que precisa ganhar, nunca o retrato antigo.
    await waitFor(() =>
      expect(assessmentsService.fetchStudentOfficialReport).toHaveBeenCalled(),
    )
    const downloadButton = await screen.findByRole('button', { name: 'Baixar PDF' })
    await waitFor(() => expect(downloadButton).not.toBeDisabled())

    await userEvent.click(downloadButton)

    await waitFor(() => {
      expect(officialReportPdf.buildOfficialReportPdf).toHaveBeenCalledWith(
        [expect.objectContaining({ situations: { 'a-1:t-1': 'C' } })],
        null,
      )
    })
  })
})
