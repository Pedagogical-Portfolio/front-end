import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { MaintenanceSettingsPage } from './MaintenanceSettingsPage'
import * as systemSettingsService from '@/services/systemSettingsService'

vi.mock('@/services/systemSettingsService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MaintenanceSettingsPage />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MaintenanceSettingsPage', () => {
  it('shows "funcionando normalmente" when inactive, and activates with a confirm step', async () => {
    vi.mocked(systemSettingsService.getMaintenanceStatus).mockResolvedValue({
      id: 's-1',
      maintenanceModeActive: false,
      maintenanceMessage: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    vi.mocked(systemSettingsService.toggleMaintenance).mockResolvedValue({
      id: 's-1',
      maintenanceModeActive: true,
      maintenanceMessage: 'Voltamos às 15h.',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    renderPage()

    expect(await screen.findByText('Sistema funcionando normalmente')).toBeInTheDocument()

    await userEvent.type(
      screen.getByLabelText('Previsão de retorno (opcional)'),
      'Voltamos às 15h.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ativar modo de manutenção' }))
    // Passa pelo ConfirmDialog — o botão de confirmação é o segundo "Ativar".
    await userEvent.click(await screen.findByRole('button', { name: 'Ativar' }))

    expect(systemSettingsService.toggleMaintenance).toHaveBeenCalledWith(
      true,
      'Voltamos às 15h.',
    )
    expect(await screen.findByText('Modo de manutenção ativado.')).toBeInTheDocument()
  })

  it('shows "modo de manutenção ativo" when active, and deactivates without a confirm step', async () => {
    vi.mocked(systemSettingsService.getMaintenanceStatus).mockResolvedValue({
      id: 's-1',
      maintenanceModeActive: true,
      maintenanceMessage: 'Voltamos às 15h.',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    vi.mocked(systemSettingsService.toggleMaintenance).mockResolvedValue({
      id: 's-1',
      maintenanceModeActive: false,
      maintenanceMessage: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    renderPage()

    expect(await screen.findByText('Modo de manutenção ativo')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Desativar modo de manutenção' }))

    expect(systemSettingsService.toggleMaintenance).toHaveBeenCalledWith(false, undefined)
    expect(await screen.findByText('Modo de manutenção desativado.')).toBeInTheDocument()
  })
})
