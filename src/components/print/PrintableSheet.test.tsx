import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PrintableSheet } from './PrintableSheet'
import * as educationNetworkService from '@/services/educationNetworkService'

vi.mock('@/services/educationNetworkService')

function renderSheet() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PrintableSheet title="Lista de alunos">
        <p>conteúdo</p>
      </PrintableSheet>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('PrintableSheet', () => {
  it('falls back to the neutral header when no school identity is configured', async () => {
    vi.mocked(educationNetworkService.fetchEducationNetwork).mockResolvedValue({
      id: 'net-1',
      name: 'Portfólio Pedagógico',
      brandLine: null,
      headerLine1: null,
      headerLine2: null,
      headerLine3: null,
      footerLine: null,
      logoPath: null,
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderSheet()

    expect(await screen.findByText('Portfólio Pedagógico')).toBeInTheDocument()
    expect(educationNetworkService.fetchEducationNetworkLogo).not.toHaveBeenCalled()
  })

  it('shows the school logo and brand line when configured, never the official-report palette', async () => {
    vi.mocked(educationNetworkService.fetchEducationNetwork).mockResolvedValue({
      id: 'net-1',
      name: 'Escola Municipal Girassol',
      brandLine: 'Secretaria Municipal de Educação',
      headerLine1: 'Rua das Flores, 123',
      headerLine2: null,
      headerLine3: null,
      footerLine: null,
      logoPath: 'logos/girassol.png',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    vi.mocked(educationNetworkService.fetchEducationNetworkLogo).mockResolvedValue(
      'blob:mock-logo-url',
    )

    renderSheet()

    expect(await screen.findByText('Escola Municipal Girassol')).toBeInTheDocument()
    expect(screen.getByText('Secretaria Municipal de Educação')).toBeInTheDocument()
    expect(screen.getByText('Rua das Flores, 123')).toBeInTheDocument()
    const logo = await screen.findByAltText('Logo de Escola Municipal Girassol')
    expect(logo).toHaveAttribute('src', 'blob:mock-logo-url')
  })
})
