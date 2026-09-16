import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ErrorLogsPage } from './ErrorLogsPage'
import * as supportService from '@/services/supportService'
import type { ErrorLog } from '@/services/supportService'

vi.mock('@/services/supportService')

function makeErrorLog(overrides: Partial<ErrorLog> = {}): ErrorLog {
  return {
    id: 'e-1',
    userId: null,
    requestId: 'req-1',
    message: 'Erro fictício',
    stackTrace: null,
    origin: 'POST /x',
    severity: 'error',
    status: 'open',
    createdAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ErrorLogsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ErrorLogsPage', () => {
  it('lists error logs and toggles a ticket status', async () => {
    vi.mocked(supportService.listErrorLogs).mockResolvedValue({
      data: [makeErrorLog()],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(supportService.toggleErrorLogStatus).mockResolvedValue(
      makeErrorLog({ status: 'closed' }),
    )

    renderPage()

    expect(await screen.findByText('Erro fictício')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))

    await waitFor(() => {
      expect(supportService.toggleErrorLogStatus).toHaveBeenCalledWith('e-1', 'closed')
    })
  })
})
