import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { AssessmentFillPage } from './AssessmentFillPage'
import * as assessmentsService from '@/services/assessmentsService'
import * as myClassroomsService from '@/services/myClassroomsService'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/services/apiClient'
import type { AcademicTerm, ClassroomAssessmentMatrix } from '@/services/assessmentsService'

vi.mock('@/services/assessmentsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/assessmentsService')>()
  return {
    ...actual,
    listAcademicTerms: vi.fn(),
    fetchClassroomMatrix: vi.fn(),
    saveAssessmentEntries: vi.fn(),
  }
})
vi.mock('@/services/myClassroomsService')
vi.mock('@/hooks/useAuth')

const CLASSROOM = {
  id: 'c-1',
  name: 'Jardim II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: false,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

const TERM: AcademicTerm = {
  id: 't-1',
  ordinal: 1,
  label: '1ª Etapa',
  startDate: '2026-02-01',
  endDate: '2026-05-01',
}

const MATRIX: ClassroomAssessmentMatrix = {
  classroomId: 'c-1',
  classroomName: 'Jardim II',
  termId: 't-1',
  students: [
    { id: 's-1', name: 'Ana' },
    { id: 's-2', name: 'Bruno' },
  ],
  fields: [
    {
      experienceField: 'O eu, o outro e o nós',
      actions: [
        { id: 'a-1', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 1', displayOrder: 1 },
        { id: 'a-2', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 2', displayOrder: 2 },
      ],
    },
  ],
  situations: {},
  justifications: {},
}

function renderPage(
  initialPath = '/my-classrooms/c-1/avaliacao/preencher',
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/my-classrooms/:classroomId/avaliacao/preencher" element={<AssessmentFillPage />} />
            <Route path="/avaliacao/:studentId/relatorio" element={<p>Relatório oficial</p>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'u-1', role: 'teacher', schoolId: 'school-1', mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [CLASSROOM],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([])
  vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([TERM])
  vi.mocked(assessmentsService.fetchClassroomMatrix).mockResolvedValue(MATRIX)
})

describe('AssessmentFillPage', () => {
  it('opens focused on that one student, with no way to switch mode or student, when a studentId is passed via URL', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentId=s-2')

    await screen.findByText('AÇÃO 1')
    expect(screen.getByRole('heading', { name: 'Avaliação de Bruno' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Turma toda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Por aluno' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Aluno' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Etapa' })).toBeInTheDocument()
  })

  it('opens on the preselected term when a termId is passed via URL', async () => {
    const secondTerm: AcademicTerm = {
      id: 't-2',
      ordinal: 2,
      label: '2ª Etapa',
      startDate: '2026-05-02',
      endDate: '2026-08-01',
    }
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([TERM, secondTerm])
    vi.mocked(assessmentsService.fetchClassroomMatrix).mockImplementation((_classroomId, termId) =>
      Promise.resolve({ ...MATRIX, termId }),
    )

    renderPage('/my-classrooms/c-1/avaliacao/preencher?termId=t-2')

    await screen.findByText('AÇÃO 1')
    expect(screen.getByRole('combobox', { name: 'Etapa' })).toHaveValue('t-2')
  })

  it('falls back to the first term when the preselected termId does not exist', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?termId=does-not-exist')

    await screen.findByText('AÇÃO 1')
    expect(screen.getByRole('combobox', { name: 'Etapa' })).toHaveValue('t-1')
  })

  it('opens in batch mode, with no way to switch mode or student, when studentIds is passed via URL', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentIds=s-1,s-2')

    await screen.findByText('AÇÃO 1')
    expect(
      screen.getByRole('heading', { name: 'Avaliação em lote — 2 aluno(s)' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Ana, Bruno/)).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Turma toda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Por aluno' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Aluno' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gerar relatório em PDF' })).not.toBeInTheDocument()
  })

  it('applies the marked situation to every selected student when saving in batch mode', async () => {
    vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([
      { id: 'e-1' },
      { id: 'e-2' },
    ])

    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentIds=s-1,s-2')
    await screen.findByText('AÇÃO 1')

    const cellGroup = screen.getByRole('group', { name: 'AÇÃO 1' })
    await userEvent.click(within(cellGroup).getByRole('button', { name: 'C' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await screen.findByText('2 lançamento(s) salvo(s) para 2 aluno(s).')
    expect(assessmentsService.saveAssessmentEntries).toHaveBeenCalledWith('c-1', {
      termId: 't-1',
      entries: [
        { studentId: 's-1', actionId: 'a-1', situation: 'C' },
        { studentId: 's-2', actionId: 'a-1', situation: 'C' },
      ],
    })
  })

  it('shows a clear empty state when the classroom academic year has no terms yet', async () => {
    vi.mocked(assessmentsService.listAcademicTerms).mockResolvedValue([])

    renderPage()

    expect(
      await screen.findByText('Nenhuma etapa cadastrada para este ano letivo'),
    ).toBeInTheDocument()
    expect(assessmentsService.fetchClassroomMatrix).not.toHaveBeenCalled()
  })

  it('resolves terms from the classroom academic year, never a server-guessed "current" cycle', async () => {
    renderPage()

    await screen.findByText('AÇÃO 1')
    expect(assessmentsService.listAcademicTerms).toHaveBeenCalledWith('ay-1')
  })

  it('shows the normal mode tabs when there is no preselected student', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher')

    expect(await screen.findByRole('tab', { name: 'Turma toda' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Por aluno' })).toBeInTheDocument()
  })

  it('shows a legend explaining what each situation code means', async () => {
    renderPage()

    expect(await screen.findByText('Consolidado')).toBeInTheDocument()
    expect(screen.getByText('Parcialmente Consolidado')).toBeInTheDocument()
    expect(screen.getByText('Não Consolidado')).toBeInTheDocument()
  })

  it('alternates row background so adjacent actions are visually separated', async () => {
    renderPage()

    const firstAction = await screen.findByText('AÇÃO 1')
    const secondAction = await screen.findByText('AÇÃO 2')
    const firstRow = firstAction.closest('tr')
    const secondRow = secondAction.closest('tr')

    expect(firstRow).not.toBeNull()
    expect(secondRow).not.toBeNull()
    expect(firstRow?.className).not.toEqual(secondRow?.className)
  })

  it('scrolls every field sideways in one shared area, keeping the action column pinned', async () => {
    vi.mocked(assessmentsService.fetchClassroomMatrix).mockResolvedValue({
      ...MATRIX,
      fields: [
        ...MATRIX.fields,
        {
          experienceField: 'Corpo, gestos e movimentos',
          actions: [
            { id: 'a-3', experienceField: 'Corpo, gestos e movimentos', text: 'AÇÃO 3', displayOrder: 3 },
          ],
        },
      ],
    })
    renderPage()

    await screen.findByText('AÇÃO 3')
    const tables = screen.getAllByRole('table')
    const scrollAreas = new Set(tables.map((table) => table.closest('.overflow-x-auto')))

    expect(tables).toHaveLength(2)
    expect(scrollAreas.size).toBe(1)
    expect(scrollAreas.has(null)).toBe(false)
    // Um ancestral com overflow-hidden/auto próprio tiraria a coluna do contêiner de rolagem único.
    for (const table of tables) {
      expect(table.closest('section')).not.toHaveClass('overflow-hidden')
      expect(table.parentElement).toBe(table.closest('section'))
    }
    expect(screen.getByText('AÇÃO 1').closest('td')).toHaveClass('sticky', 'left-0')
    expect(screen.getByText('AÇÃO 3').closest('td')).toHaveClass('sticky', 'left-0')
    // Mesma largura fixa em todos os campos: o texto quebra em linhas em vez de alargar a coluna.
    for (const text of ['AÇÃO 1', 'AÇÃO 2', 'AÇÃO 3']) {
      expect(screen.getByText(text)).toHaveClass('w-64')
    }
    for (const table of tables) {
      expect(table.querySelector('thead th div')).toHaveClass('w-64')
    }
    expect(screen.getByRole('heading', { name: 'Corpo, gestos e movimentos' })).toHaveClass(
      'sticky',
      'left-0',
    )
  })

  it('does not force a wide scroll area in the per-student list, where there is no table', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentId=s-1')

    await screen.findByText('AÇÃO 1')

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(document.querySelector('.overflow-x-auto')).toBeNull()
  })

  describe('Não avaliado', () => {
    async function openNotAssessedFor(groupName: string) {
      const cellGroup = await screen.findByRole('group', { name: groupName })
      await userEvent.click(within(cellGroup).getByRole('button', { name: 'NA' }))
      return screen.findByRole('textbox', { name: /justificativa/i })
    }

    it('offers "Não avaliado" next to C, PC and NC', async () => {
      renderPage()

      const cellGroup = await screen.findByRole('group', { name: 'Ana — AÇÃO 1' })

      expect(within(cellGroup).getAllByRole('button').map((button) => button.textContent)).toEqual([
        'C',
        'PC',
        'NC',
        'NA',
      ])
      expect(within(cellGroup).getByRole('button', { name: 'NA' })).toHaveAttribute(
        'title',
        'Não avaliado',
      )
    })

    it('asks for the justification and keeps Confirmar disabled while it is blank', async () => {
      renderPage()

      const textbox = await openNotAssessedFor('Ana — AÇÃO 1')
      const confirm = screen.getByRole('button', { name: 'Confirmar' })
      expect(confirm).toBeDisabled()

      await userEvent.type(textbox, '   ')
      expect(confirm).toBeDisabled()

      await userEvent.type(textbox, 'Aluna faltou')
      expect(confirm).toBeEnabled()
    })

    it('saves "NA" together with the trimmed justification', async () => {
      vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([{ id: 'e-1' }])
      renderPage()

      const textbox = await openNotAssessedFor('Ana — AÇÃO 1')
      await userEvent.type(textbox, '  Aluna faltou na semana  ')
      await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

      await waitFor(() => {
        expect(assessmentsService.saveAssessmentEntries).toHaveBeenCalledWith('c-1', {
          termId: 't-1',
          entries: [
            { studentId: 's-1', actionId: 'a-1', situation: 'NA', justification: 'Aluna faltou na semana' },
          ],
        })
      })
    })

    it('discards the justification when the teacher switches the cell to another situation', async () => {
      vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([{ id: 'e-1' }])
      renderPage()

      const textbox = await openNotAssessedFor('Ana — AÇÃO 1')
      await userEvent.type(textbox, 'Aluna faltou')
      await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
      const cellGroup = screen.getByRole('group', { name: 'Ana — AÇÃO 1' })
      await userEvent.click(within(cellGroup).getByRole('button', { name: 'PC' }))
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

      await waitFor(() => {
        expect(assessmentsService.saveAssessmentEntries).toHaveBeenCalled()
      })
      const [, input] = vi.mocked(assessmentsService.saveAssessmentEntries).mock.calls[0]
      expect(input.entries).toEqual([{ studentId: 's-1', actionId: 'a-1', situation: 'PC' }])
      expect(input.entries[0]).not.toHaveProperty('justification')
    })

    it('shows the saved justification on reopening, and lets the teacher clear the mark', async () => {
      vi.mocked(assessmentsService.fetchClassroomMatrix).mockResolvedValue({
        ...MATRIX,
        situations: { 's-1:a-1': 'NA' },
        justifications: { 's-1:a-1': 'Sem condições de observar' },
      })
      renderPage()

      const textbox = await openNotAssessedFor('Ana — AÇÃO 1')
      expect(textbox).toHaveValue('Sem condições de observar')

      await userEvent.click(screen.getByRole('button', { name: 'Limpar marcação' }))
      const cellGroup = screen.getByRole('group', { name: 'Ana — AÇÃO 1' })
      expect(within(cellGroup).getByRole('button', { name: 'NA' })).toHaveAttribute(
        'aria-pressed',
        'false',
      )
    })

    it('applies one justification to every selected student in batch mode', async () => {
      vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([{ id: 'e-1' }])
      renderPage('/my-classrooms/c-1/avaliacao/preencher?studentIds=s-1,s-2')

      const textbox = await openNotAssessedFor('AÇÃO 1')
      await userEvent.type(textbox, 'Atividade não aplicada')
      await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

      await waitFor(() => {
        expect(assessmentsService.saveAssessmentEntries).toHaveBeenCalledWith('c-1', {
          termId: 't-1',
          entries: [
            { studentId: 's-1', actionId: 'a-1', situation: 'NA', justification: 'Atividade não aplicada' },
            { studentId: 's-2', actionId: 'a-1', situation: 'NA', justification: 'Atividade não aplicada' },
          ],
        })
      })
    })
  })

  it('invalidates the official report cache of every affected student after saving', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    queryClient.setQueryData(['official-report', 's-1'], { situations: {} })
    vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([
      { id: 'entry-1' },
    ])

    renderPage('/my-classrooms/c-1/avaliacao/preencher', queryClient)
    await screen.findByText('AÇÃO 1')

    const cellGroup = screen.getByRole('group', { name: 'Ana — AÇÃO 1' })
    await userEvent.click(within(cellGroup).getByRole('button', { name: 'C' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await screen.findByText('1 lançamento(s) salvo(s).')

    expect(queryClient.getQueryState(['official-report', 's-1'])?.isInvalidated).toBe(
      true,
    )
  })

  it('saves what was marked before opening the PDF report, so the report shows it', async () => {
    vi.mocked(assessmentsService.saveAssessmentEntries).mockResolvedValue([{ id: 'e-1' }])

    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentId=s-2')
    await screen.findByText('AÇÃO 1')

    const cellGroup = screen.getByRole('group', { name: 'AÇÃO 1' })
    await userEvent.click(within(cellGroup).getByRole('button', { name: 'PC' }))
    await userEvent.click(screen.getByRole('button', { name: 'Gerar relatório em PDF' }))

    expect(await screen.findByText('Relatório oficial')).toBeInTheDocument()
    expect(assessmentsService.saveAssessmentEntries).toHaveBeenCalledWith('c-1', {
      termId: 't-1',
      entries: [{ studentId: 's-2', actionId: 'a-1', situation: 'PC' }],
    })
  })

  it('stays on the form with the reason when saving before the PDF fails', async () => {
    vi.mocked(assessmentsService.saveAssessmentEntries).mockRejectedValue(
      new ApiError(400, { code: 'VALIDATION_ERROR', message: '2ª Etapa ainda não começou.' }),
    )

    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentId=s-2')
    await screen.findByText('AÇÃO 1')

    const cellGroup = screen.getByRole('group', { name: 'AÇÃO 1' })
    await userEvent.click(within(cellGroup).getByRole('button', { name: 'C' }))
    await userEvent.click(screen.getByRole('button', { name: 'Gerar relatório em PDF' }))

    expect(await screen.findByText('2ª Etapa ainda não começou.')).toBeInTheDocument()
    expect(screen.queryByText('Relatório oficial')).not.toBeInTheDocument()
    expect(screen.getByText('1 alteração(ões) não salva(s)')).toBeInTheDocument()
  })

  it('opens the PDF report right away when there is nothing to save', async () => {
    renderPage('/my-classrooms/c-1/avaliacao/preencher?studentId=s-2')
    await screen.findByText('AÇÃO 1')

    await userEvent.click(screen.getByRole('button', { name: 'Gerar relatório em PDF' }))

    expect(await screen.findByText('Relatório oficial')).toBeInTheDocument()
    expect(assessmentsService.saveAssessmentEntries).not.toHaveBeenCalled()
  })
})
