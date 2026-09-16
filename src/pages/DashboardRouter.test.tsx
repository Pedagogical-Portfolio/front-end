import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardRouter } from './DashboardRouter'
import { useAuth } from '@/hooks/useAuth'
import type { AuthenticatedUser } from '@/services/authService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/metricsService')
vi.mock('@/services/reportCyclesService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/academicYearsService')

function renderAs(role: AuthenticatedUser['role']) {
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'u-1', role, schoolId: 'school-1', mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardRouter />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DashboardRouter', () => {
  it('renders the institutional dashboard for the principal', async () => {
    renderAs('principal')
    // Cruza uma fronteira real de React.lazy/Suspense — o import()
    // dinâmico é mais lento para resolver num teste do que os 5s padrão.
    expect(await screen.findByText('Dashboard geral', {}, { timeout: 15000 })).toBeInTheDocument()
  })

  it('renders the classroom-level dashboard for the coordinator', async () => {
    renderAs('coordinator')
    expect(await screen.findByText('Métricas', {}, { timeout: 15000 })).toBeInTheDocument()
  })
})
