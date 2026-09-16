import { StrictMode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { NewRecordPage } from './NewRecordPage'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as bnccService from '@/services/bnccService'
import * as pedagogicalRecordsService from '@/services/pedagogicalRecordsService'
import * as offlineRecordQueue from '@/services/offlineRecordQueue'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { ApiError } from '@/services/apiClient'
import type { Student } from '@/services/studentsService'
import type { PedagogicalRecord } from '@/services/pedagogicalRecordsService'
import type { BnccCompetency } from '@/services/bnccService'

vi.mock('@/services/myClassroomsService')
vi.mock('@/services/bnccService')
vi.mock('@/services/pedagogicalRecordsService')
vi.mock('@/services/offlineRecordQueue')
vi.mock('@/hooks/useOnlineStatus')

const CLASSROOM = {
  id: 'c-1',
  name: 'Maternal II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: false,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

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

function makeRecord(): PedagogicalRecord {
  return {
    id: 'r-1',
    description: 'Observação',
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
  }
}

function renderAt(
  initialPath: string,
  options: {
    classrooms?: typeof CLASSROOM[]
    online?: boolean
    bnccCompetencies?: BnccCompetency[]
  } = {},
) {
  const { classrooms = [CLASSROOM], online = true, bnccCompetencies = [] } = options
  vi.mocked(useOnlineStatus).mockReturnValue(online)
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: classrooms,
    meta: { page: 1, pageSize: 100, total: classrooms.length },
  })
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([STUDENT])
  vi.mocked(bnccService.listBnccCompetencies).mockResolvedValue(bnccCompetencies)

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // StrictMode, igual ao app de verdade (ver main.tsx): ele roda todo
  // efeito duas vezes de propósito em desenvolvimento, e é exatamente sob
  // essa condição que o pré-preenchimento vindo da URL se perdia (uma flag
  // booleana "já passou da primeira renderização" não distingue a 2ª
  // chamada do StrictMode de uma mudança real de turma). Sem StrictMode
  // aqui, esse teste passaria mesmo com o bug presente.
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[initialPath]}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <NewRecordPage />
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    </StrictMode>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('NewRecordPage', () => {
  it('pre-fills classroom and students from the URL (coming from the classroom roster)', async () => {
    renderAt('/registros/novo?classroomId=c-1&studentIds=s-1')

    const confirmation = (await screen.findByText('Registrando para')).closest('div')
    expect(confirmation).not.toBeNull()
    expect(confirmation).toHaveTextContent('Maria Silva')
  })

  it('requires a classroom, students and a description before submitting', async () => {
    renderAt('/registros/novo')

    await userEvent.click(screen.getByRole('button', { name: 'Salvar registro' }))
    expect(await screen.findByText('Selecione a turma.')).toBeInTheDocument()
  })

  it('submits online and sends one offlineId per selected student', async () => {
    vi.mocked(pedagogicalRecordsService.createRecordBatch).mockResolvedValue([makeRecord()])

    renderAt('/registros/novo?classroomId=c-1&studentIds=s-1')
    await screen.findByText('Registrando para')

    // Vindo da turma, o padrão agora é Avaliativo — este teste exercita
    // deliberadamente o caminho Informativo, então troca de propósito.
    await userEvent.selectOptions(screen.getByLabelText('Tipo de registro'), 'Informativo')
    await userEvent.type(screen.getByLabelText('Observação'), 'Brincou com blocos.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar registro' }))

    await waitFor(() => {
      expect(pedagogicalRecordsService.createRecordBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Brincou com blocos.',
          recordType: 'informative',
          items: [{ studentId: 's-1', offlineId: expect.any(String) }],
        }),
      )
    })
  })

  it('queues offline when there is no connection, instead of losing the record', async () => {
    vi.mocked(offlineRecordQueue.enqueueRecordBatch).mockResolvedValue({
      id: 'queued-1',
      payload: {
        description: 'Sem internet agora.',
        recordType: 'informative',
        items: [{ studentId: STUDENT.id, offlineId: 'offline-1' }],
      },
      createdAt: '2026-02-01T00:00:00.000Z',
    })

    renderAt('/registros/novo?classroomId=c-1&studentIds=s-1', { online: false })
    await screen.findByText('Registrando para')

    await userEvent.selectOptions(screen.getByLabelText('Tipo de registro'), 'Informativo')
    await userEvent.type(screen.getByLabelText('Observação'), 'Sem internet agora.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar registro' }))

    await waitFor(() => {
      expect(offlineRecordQueue.enqueueRecordBatch).toHaveBeenCalled()
      expect(pedagogicalRecordsService.createRecordBatch).not.toHaveBeenCalled()
    })
  })

  it('keeps the error on screen for an application error instead of queueing offline', async () => {
    vi.mocked(pedagogicalRecordsService.createRecordBatch).mockRejectedValue(
      new ApiError(400, { code: 'VALIDATION_ERROR', message: 'Descrição obrigatória' }),
    )

    renderAt('/registros/novo?classroomId=c-1&studentIds=s-1')
    await screen.findByText('Registrando para')

    await userEvent.selectOptions(screen.getByLabelText('Tipo de registro'), 'Informativo')
    await userEvent.type(screen.getByLabelText('Observação'), 'Texto qualquer.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar registro' }))

    expect(await screen.findByText('Descrição obrigatória')).toBeInTheDocument()
    expect(offlineRecordQueue.enqueueRecordBatch).not.toHaveBeenCalled()
  })

  it('requires an explicitly chosen level for every checked BNCC competency', async () => {
    renderAt('/registros/novo?classroomId=c-1&studentIds=s-1', {
      bnccCompetencies: [
        {
          id: 'comp-1',
          code: 'EI-EO-01',
          description: 'Conviver com crianças e adultos',
          experienceField: 'O eu, o outro e o nós',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    })
    await screen.findByText('Registrando para')

    // Já chega em Avaliativo (vindo da turma) — só falta marcar a
    // competência.
    await userEvent.click(await screen.findByRole('checkbox', { name: /EI-EO-01/ }))

    // Sem nenhum nível pré-selecionado: nunca deveria vir com um valor que
    // ninguém escolheu.
    const levelSelect = screen.getByLabelText('Nível observado em EI-EO-01')
    expect(levelSelect).toHaveValue('')

    await userEvent.type(screen.getByLabelText('Observação'), 'Brincou bem com os colegas.')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar registro' }))

    expect(
      await screen.findByText('Escolha o nível observado para todas as competências marcadas.'),
    ).toBeInTheDocument()
    expect(pedagogicalRecordsService.createRecordBatch).not.toHaveBeenCalled()

    await userEvent.selectOptions(levelSelect, 'Consolidado')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar registro' }))

    await waitFor(() => {
      expect(pedagogicalRecordsService.createRecordBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          bnccObservations: [{ competencyId: 'comp-1', developmentLevel: 'consolidated' }],
        }),
      )
    })
  })

  it('clears the selected students when the classroom is changed by the user', async () => {
    renderAt('/registros/novo?classroomId=c-1&studentIds=s-1', {
      classrooms: [CLASSROOM, { ...CLASSROOM, id: 'c-2', name: 'Maternal I' }],
    })
    await screen.findByText('Registrando para')

    await userEvent.selectOptions(screen.getByLabelText('Turma'), 'c-2')

    // A troca de turma some com a seleção anterior — manter alunos de outra
    // turma marcados silenciosamente não faz sentido.
    await waitFor(() => {
      expect(screen.queryByText('Registrando para')).not.toBeInTheDocument()
    })
  })
})
