import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { EditRecordPage } from './EditRecordPage'
import * as pedagogicalRecordsService from '@/services/pedagogicalRecordsService'
import * as myClassroomsService from '@/services/myClassroomsService'
import { ApiError } from '@/services/apiClient'
import type { RecordWithBnccIds } from '@/services/pedagogicalRecordsService'
import type { Student } from '@/services/studentsService'

vi.mock('@/services/pedagogicalRecordsService')
vi.mock('@/services/myClassroomsService')

const STUDENT: Student = {
  id: 's-1',
  name: 'Maria Silva',
  dateOfBirth: '2019-05-10',
  registrationNumber: null,
  schoolId: 'school-1',
  imageConsentGiven: true,
  imageConsentDate: null,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function makeRecord(overrides: Partial<RecordWithBnccIds> = {}): RecordWithBnccIds {
  return {
    id: 'r-1',
    description: 'Observação original.',
    recordType: 'informative',
    mediaUrl: null,
    offlineId: null,
    synced: true,
    isDevelopmentMilestone: false,
    studentId: STUDENT.id,
    teacherId: 't-1',
    schoolId: 'school-1',
    status: 'active',
    recordedAt: '2026-02-01T00:00:00.000Z',
    createdAt: '2026-02-01T00:00:00.000Z',
    bnccCompetencyIds: [],
    ...overrides,
  }
}

function renderAt(recordId = 'r-1') {
  vi.mocked(myClassroomsService.listAllMyStudents).mockResolvedValue([STUDENT])
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[`/registros/${recordId}/editar`]}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <Routes>
            <Route path="/registros/:recordId/editar" element={<EditRecordPage />} />
          </Routes>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('EditRecordPage', () => {
  it('pre-fills the description and milestone checkbox from the existing record', async () => {
    vi.mocked(pedagogicalRecordsService.fetchPedagogicalRecord).mockResolvedValue(makeRecord())

    renderAt()

    expect(await screen.findByDisplayValue('Observação original.')).toBeInTheDocument()
    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
  })

  it('does not offer to change the record type or BNCC links', async () => {
    vi.mocked(pedagogicalRecordsService.fetchPedagogicalRecord).mockResolvedValue(
      makeRecord({ recordType: 'evaluative', bnccCompetencyIds: ['comp-1'] }),
    )

    renderAt()
    await screen.findByDisplayValue('Observação original.')

    expect(screen.queryByLabelText('Tipo de registro')).not.toBeInTheDocument()
    expect(screen.getByText(/não podem ser alterados depois de criado/)).toBeInTheDocument()
  })

  it('saves the edited description and navigates back to my records', async () => {
    vi.mocked(pedagogicalRecordsService.fetchPedagogicalRecord).mockResolvedValue(makeRecord())
    vi.mocked(pedagogicalRecordsService.updatePedagogicalRecord).mockResolvedValue(
      makeRecord({ description: 'Observação corrigida.' }),
    )

    renderAt()
    const textarea = await screen.findByDisplayValue('Observação original.')
    await userEvent.clear(textarea)
    await userEvent.type(textarea, 'Observação corrigida.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => {
      expect(pedagogicalRecordsService.updatePedagogicalRecord).toHaveBeenCalledWith('r-1', {
        description: 'Observação corrigida.',
        isDevelopmentMilestone: false,
      })
    })
  })

  it('keeps the error on screen when saving fails', async () => {
    vi.mocked(pedagogicalRecordsService.fetchPedagogicalRecord).mockResolvedValue(makeRecord())
    vi.mocked(pedagogicalRecordsService.updatePedagogicalRecord).mockRejectedValue(
      new ApiError(400, { code: 'VALIDATION_ERROR', message: 'Descrição inválida' }),
    )

    renderAt()
    await screen.findByDisplayValue('Observação original.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Descrição inválida')).toBeInTheDocument()
  })
})
