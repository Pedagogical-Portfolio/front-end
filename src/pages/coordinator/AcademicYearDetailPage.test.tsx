import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AcademicYearDetailPage } from './AcademicYearDetailPage'
import * as academicYearsService from '@/services/academicYearsService'
import * as assessmentsService from '@/services/assessmentsService'

vi.mock('@/services/academicYearsService')
vi.mock('@/services/assessmentsService')

const ACADEMIC_YEAR = {
  id: 'ay-1',
  schoolId: 'school-1',
  year: 2026,
  startDate: '2026-02-01T00:00:00.000Z',
  endDate: '2026-12-15T00:00:00.000Z',
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

const TERMS = [
  { id: 'term-1', ordinal: 1, label: '1ª Etapa', startDate: '2026-02-01', endDate: '2026-05-01' },
  { id: 'term-2', ordinal: 2, label: '2ª Etapa', startDate: '2026-05-01', endDate: '2026-09-01' },
  { id: 'term-3', ordinal: 3, label: '3ª Etapa', startDate: '2026-09-01', endDate: '2026-12-15' },
]

function renderAt(academicYearId = 'ay-1') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[`/academic-years/${academicYearId}`]}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <Routes>
            <Route path="/academic-years/:academicYearId" element={<AcademicYearDetailPage />} />
          </Routes>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(academicYearsService.fetchAcademicYear).mockResolvedValue(ACADEMIC_YEAR)
  vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue(TERMS)
})

describe('AcademicYearDetailPage', () => {
  it('shows the 3 etapas with their current dates', async () => {
    renderAt()

    expect(await screen.findByText('1ª Etapa')).toBeInTheDocument()
    expect(screen.getByText('2ª Etapa')).toBeInTheDocument()
    expect(screen.getByText('3ª Etapa')).toBeInTheDocument()
  })

  it('offers a single way back: the breadcrumb arrow', async () => {
    renderAt()
    await screen.findByText('1ª Etapa')

    expect(screen.getAllByRole('link', { name: 'Voltar' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeInTheDocument()
  })

  it('saves the 3 etapas together when the dates are valid', async () => {
    vi.mocked(academicYearsService.updateAcademicYearTerms).mockResolvedValue(TERMS)

    renderAt()
    await screen.findByText('1ª Etapa')

    const startInputs = screen.getAllByLabelText('Início')
    await userEvent.clear(startInputs[1])
    await userEvent.type(startInputs[1], '2026-05-10')

    await userEvent.click(screen.getByRole('button', { name: 'Salvar etapas' }))

    expect(academicYearsService.updateAcademicYearTerms).toHaveBeenCalledWith('ay-1', [
      { id: 'term-1', startDate: '2026-02-01', endDate: '2026-05-01' },
      { id: 'term-2', startDate: '2026-05-10', endDate: '2026-09-01' },
      { id: 'term-3', startDate: '2026-09-01', endDate: '2026-12-15' },
    ])
    expect(await screen.findByText('Etapas atualizadas.')).toBeInTheDocument()
  })

  it('blocks saving when a term would overlap the next one, without calling the API', async () => {
    renderAt()
    await screen.findByText('1ª Etapa')

    const startInputs = screen.getAllByLabelText('Início')
    await userEvent.clear(startInputs[1])
    await userEvent.type(startInputs[1], '2026-04-01')

    await userEvent.click(screen.getByRole('button', { name: 'Salvar etapas' }))

    expect(
      await screen.findByText('Não pode começar antes do fim de 1ª Etapa'),
    ).toBeInTheDocument()
    expect(academicYearsService.updateAcademicYearTerms).not.toHaveBeenCalled()
  })

  it('blocks saving when a date falls outside the academic year period', async () => {
    renderAt()
    await screen.findByText('1ª Etapa')

    const startInputs = screen.getAllByLabelText('Início')
    await userEvent.clear(startInputs[0])
    await userEvent.type(startInputs[0], '2026-01-01')

    await userEvent.click(screen.getByRole('button', { name: 'Salvar etapas' }))

    expect(await screen.findByText('Fora do período do ano letivo')).toBeInTheDocument()
    expect(academicYearsService.updateAcademicYearTerms).not.toHaveBeenCalled()
  })
})
