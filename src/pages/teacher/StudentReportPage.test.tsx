import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StudentReportPage } from './StudentReportPage'
import * as recordsService from '@/services/pedagogicalRecordsService'

vi.mock('@/services/pedagogicalRecordsService', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/pedagogicalRecordsService')>()
  return { ...actual, fetchStudentReport: vi.fn() }
})

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/relatorio/s-1']}>
        <Routes>
          <Route path="/relatorio/:studentId" element={<StudentReportPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('StudentReportPage', () => {
  it('renders the portfolio with summary, BNCC table and records', async () => {
    vi.mocked(recordsService.fetchStudentReport).mockResolvedValue({
      studentId: 's-1',
      studentName: 'Maria Silva',
      totalRecords: 1,
      milestoneCount: 1,
      competencySummary: [
        {
          competencyId: 'b-1',
          code: 'EI-EO-01',
          description: 'Conviver com crianças e adultos',
          experienceField: 'O eu, o outro e o nós',
          occurrences: 2,
          latestLevel: 'consolidated',
        },
      ],
      growthMap: {
        fields: [
          {
            experienceField: 'O eu, o outro e o nós',
            currentLevel: 'consolidated',
            timeline: [
              {
                recordedAt: '2026-07-10T14:30:00.000Z',
                level: 'consolidated',
                competencyCode: 'EI-EO-01',
              },
            ],
          },
        ],
        updatedAt: '2026-07-10T14:30:00.000Z',
      },
      records: [
        {
          id: 'r-1',
          description: 'Participou da roda de conversa.',
          recordType: 'evaluative',
          mediaUrl: null,
          offlineId: null,
          synced: true,
          isDevelopmentMilestone: true,
          studentId: 's-1',
          teacherId: 't-1',
          schoolId: 'school-1',
          status: 'active',
          recordedAt: '2026-07-10T14:30:00.000Z',
          createdAt: '2026-07-10T14:30:00.000Z',
          competencies: [],
        },
      ],
    })

    renderPage()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('Mapa de crescimento')).toBeInTheDocument()
    expect(screen.getByText('Campos de Experiência trabalhados')).toBeInTheDocument()
    expect(screen.getByText('EI-EO-01')).toBeInTheDocument()
    // "Consolidado" aparece duas vezes de propósito: no mapa de crescimento
    // (visual) e na tabela de competências (detalhe) — não é duplicidade.
    expect(screen.getAllByText('Consolidado').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Participou da roda de conversa.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Baixar PDF/ })).toBeEnabled()
  })

  it('shows an empty state when the period has no records', async () => {
    vi.mocked(recordsService.fetchStudentReport).mockResolvedValue({
      studentId: 's-1',
      studentName: 'Maria Silva',
      totalRecords: 0,
      milestoneCount: 0,
      competencySummary: [],
      growthMap: { fields: [], updatedAt: null },
      records: [],
    })

    renderPage()

    expect(await screen.findByText('Nenhum registro no período')).toBeInTheDocument()
  })
})
