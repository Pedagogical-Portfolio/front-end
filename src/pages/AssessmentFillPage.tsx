import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineClipboardDocumentCheck,
  HiOutlineDocumentArrowDown,
  HiOutlineUser,
} from 'react-icons/hi2'
import { Button, EmptyState, Modal, PencilLoader, Select, Tabs, Textarea } from '@/components/ui'
import { Breadcrumb, PageContainer, PageHeader, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { useValidatedSelection } from '@/hooks/useValidatedSelection'
import { useClassroomWorkspaceContext } from '@/hooks/useClassroomWorkspaceContext'
import { ApiError } from '@/services/apiClient'
import {
  fetchClassroomMatrix,
  listAcademicTerms,
  saveAssessmentEntries,
  ASSESSMENT_JUSTIFICATION_MAX_LENGTH,
  ASSESSMENT_SITUATIONS,
  ASSESSMENT_SITUATION_LABELS,
  NOT_ASSESSED_SITUATION,
  type AssessmentAction,
  type AssessmentSituation,
} from '@/services/assessmentsService'
import { cn } from '@/utils/cn'

// Larguras fixas, iguais em todos os campos: sem elas cada tabela mediria a coluna pelo texto mais
// longo, sem quebrar linha, e a Ação ficaria larga e diferente de um campo para o outro.
const ACTION_COLUMN_WIDTH = 'w-64'
const STUDENT_COLUMN_WIDTH = 'w-36'

type FillMode = 'grid' | 'student'

// Marca em edição: a justificativa só existe junto com 'NA'; trocar de situação a descarta.
interface Mark {
  situation: AssessmentSituation | null
  justification?: string
}

interface JustificationTarget {
  action: AssessmentAction
  // Sem aluno = lote: a justificativa vale para todos os selecionados.
  student: { id: string; name: string } | null
  initialText: string
  isMarked: boolean
}

function cellKey(studentId: string, actionId: string): string {
  return `${studentId}:${actionId}`
}

// Clicar no código já marcado desmarca (volta a "ainda não avaliada"). "Não avaliado" pede a
// justificativa: tocar nele, marcado ou não, abre o campo (onde também dá para limpar a marcação).
function SituationPicker({
  value,
  justification,
  onChange,
  onNotAssessed,
  ariaLabel,
}: {
  value?: string
  justification?: string
  onChange: (situation: AssessmentSituation | null) => void
  onNotAssessed: () => void
  ariaLabel: string
}) {
  return (
    <div className="flex justify-center gap-0.5" role="group" aria-label={ariaLabel}>
      {ASSESSMENT_SITUATIONS.map((situation) => {
        const isActive = value === situation
        const isNotAssessed = situation === NOT_ASSESSED_SITUATION
        return (
          <button
            key={situation}
            type="button"
            aria-pressed={isActive}
            title={
              isNotAssessed && isActive && justification
                ? `${ASSESSMENT_SITUATION_LABELS[situation]}: ${justification}`
                : ASSESSMENT_SITUATION_LABELS[situation]
            }
            onClick={() => (isNotAssessed ? onNotAssessed() : onChange(isActive ? null : situation))}
            className={cn(
              'h-7 w-8 cursor-pointer rounded border-soft text-2xs font-medium transition-colors',
              'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2',
              isActive
                ? cn(
                    'text-white focus-visible:outline-white',
                    // Cinza escuro, distinto do verde de C, PC e NC: "não avaliado" não é um grau.
                    isNotAssessed
                      ? 'border-slate-dark bg-slate-dark'
                      : 'border-chalkboard bg-chalkboard',
                  )
                : 'border-chalk-dust bg-white text-slate-mid hover:border-chalkboard-light hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline-chalkboard',
            )}
          >
            {situation}
          </button>
        )
      })}
    </div>
  )
}

function NotAssessedModal({
  target,
  onConfirm,
  onClear,
  onClose,
}: {
  target: JustificationTarget | null
  onConfirm: (justification: string) => void
  onClear: () => void
  onClose: () => void
}) {
  // key: cada abertura recomeça do texto da marcação atual, nunca do rascunho anterior.
  return (
    <NotAssessedModalBody
      key={target ? `${target.student?.id ?? 'lote'}:${target.action.id}` : 'fechado'}
      target={target}
      onConfirm={onConfirm}
      onClear={onClear}
      onClose={onClose}
    />
  )
}

function NotAssessedModalBody({
  target,
  onConfirm,
  onClear,
  onClose,
}: {
  target: JustificationTarget | null
  onConfirm: (justification: string) => void
  onClear: () => void
  onClose: () => void
}) {
  const [text, setText] = useState(target?.initialText ?? '')
  const trimmed = text.trim()

  return (
    <Modal
      isOpen={target !== null}
      onClose={onClose}
      title="Ação não avaliada"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {target?.isMarked && (
            <Button variant="ghost" onClick={onClear}>
              Limpar marcação
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={trimmed.length === 0} onClick={() => onConfirm(trimmed)}>
            Confirmar
          </Button>
        </div>
      }
    >
      {target && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-mid">
            {target.student ? `${target.student.name} — ` : ''}
            {target.action.text}
          </p>
          <Textarea
            label="Justificativa"
            placeholder="Por que esta ação não foi avaliada?"
            maxLength={ASSESSMENT_JUSTIFICATION_MAX_LENGTH}
            value={text}
            onChange={(event) => setText(event.target.value)}
            helperText={`${text.length} de ${ASSESSMENT_JUSTIFICATION_MAX_LENGTH} caracteres. Obrigatória para "Não avaliado".`}
            autoFocus
          />
        </div>
      )}
    </Modal>
  )
}

// Dois modos: grade (turma toda por ação, o rápido) e por aluno (revisar uma criança).
export function AssessmentFillPage() {
  const { classroomId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const preselectedStudentId = searchParams.get('studentId')
  const preselectedTermId = searchParams.get('termId')
  // ?studentIds= abre o modo de lote: marca cada ação uma vez e aplica a todos os selecionados.
  const studentIdsParam = searchParams.get('studentIds')
  const batchStudentIds = useMemo(
    () => (studentIdsParam ? studentIdsParam.split(',').filter(Boolean) : []),
    [studentIdsParam],
  )
  const isBatchMode = batchStudentIds.length > 0

  const [mode, setMode] = useState<FillMode>(preselectedStudentId ? 'student' : 'grid')
  const [termId, setTermId] = useState(preselectedTermId ?? '')
  const [studentId, setStudentId] = useState(preselectedStudentId ?? '')
  const [pending, setPending] = useState<Record<string, Mark>>({})
  const [batchPending, setBatchPending] = useState<Record<string, Mark>>({})
  const [justificationTarget, setJustificationTarget] = useState<JustificationTarget | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Ano letivo da TURMA, nunca o ciclo "vigente" por data (falhava em silêncio quando nenhum ciclo cobria hoje).
  const {
    academicYearId,
    isLoading: workspaceLoading,
    isError: workspaceError,
  } = useClassroomWorkspaceContext(classroomId)
  const termsQuery = useQuery({
    queryKey: ['assessment-terms', academicYearId],
    queryFn: () => listAcademicTerms(academicYearId),
    enabled: Boolean(academicYearId),
  })

  useValidatedSelection(termsQuery.data, termId, setTermId)

  const matrixQuery = useQuery({
    queryKey: ['assessment-matrix', classroomId, termId],
    queryFn: () => fetchClassroomMatrix(classroomId, termId),
    enabled: Boolean(classroomId && termId),
  })

  const matrix = matrixQuery.data
  useValidatedSelection(matrix?.students, studentId, setStudentId, !isBatchMode)

  // Trocar de etapa descarta o rascunho: salvá-lo lançaria na coluna errada.
  useEffect(() => {
    setPending({})
    setBatchPending({})
  }, [termId])

  const situationOf = (student: string, action: string): string | undefined => {
    const key = cellKey(student, action)
    if (key in pending) return pending[key].situation ?? undefined
    return matrix?.situations[key]
  }

  const justificationOf = (student: string, action: string): string | undefined => {
    const key = cellKey(student, action)
    if (key in pending) return pending[key].justification
    return matrix?.justifications?.[key]
  }

  const setSituation = (
    student: string,
    action: string,
    situation: AssessmentSituation | null,
    justification?: string,
  ) => {
    setPending((current) => ({
      ...current,
      [cellKey(student, action)]: { situation, justification },
    }))
  }

  const setBatchSituation = (
    action: string,
    situation: AssessmentSituation | null,
    justification?: string,
  ) => {
    setBatchPending((current) => ({ ...current, [action]: { situation, justification } }))
  }

  const openJustification = (action: AssessmentAction, student: { id: string; name: string } | null) => {
    const isMarked = (student ? situationOf(student.id, action.id) : batchPending[action.id]?.situation) === NOT_ASSESSED_SITUATION
    const initialText = isMarked
      ? ((student ? justificationOf(student.id, action.id) : batchPending[action.id]?.justification) ?? '')
      : ''
    setJustificationTarget({ action, student, initialText, isMarked })
  }

  const applyJustification = (justification: string | null) => {
    if (!justificationTarget) return
    const { action, student } = justificationTarget
    const situation = justification === null ? null : NOT_ASSESSED_SITUATION
    const text = justification ?? undefined
    if (student) setSituation(student.id, action.id, situation, text)
    else setBatchSituation(action.id, situation, text)
    setJustificationTarget(null)
  }

  const pendingCount = isBatchMode ? Object.keys(batchPending).length : Object.keys(pending).length

  const submitEntries = async (
    entries: {
      studentId: string
      actionId: string
      situation: AssessmentSituation
      justification?: string
    }[],
    affectedStudentIds: string[],
    successMessage: (count: number) => string,
    onSuccess: () => void,
  ): Promise<boolean> => {
    setIsSaving(true)
    try {
      const result = await saveAssessmentEntries(classroomId, { termId, entries })
      showToast({ message: successMessage(result.length), variant: 'success' })
      onSuccess()
      // Invalida o relatório oficial, senão ele seguiria mostrando o retrato de antes do preenchimento.
      await Promise.all([
        matrixQuery.refetch(),
        ...affectedStudentIds.map((affectedStudentId) =>
          queryClient.invalidateQueries({
            queryKey: ['official-report', affectedStudentId],
          }),
        ),
      ])
      return true
    } catch (error) {
      showToast({
        message:
          error instanceof ApiError ? error.message : 'Não foi possível salvar.',
        variant: 'error',
      })
      return false
    } finally {
      setIsSaving(false)
    }
  }

  const save = async (): Promise<boolean> => {
    if (!matrix) return false

    if (isBatchMode) {
      const entries = Object.entries(batchPending)
        .filter(([, mark]) => mark.situation !== null)
        .flatMap(([actionId, mark]) =>
          batchStudentIds.map((student) => ({
            studentId: student,
            actionId,
            situation: mark.situation as AssessmentSituation,
            ...(mark.situation === NOT_ASSESSED_SITUATION && { justification: mark.justification }),
          })),
        )
      if (entries.length === 0) return true
      return submitEntries(
        entries,
        batchStudentIds,
        (count) => `${count} lançamento(s) salvo(s) para ${batchStudentIds.length} aluno(s).`,
        () => setBatchPending({}),
      )
    }

    // Desmarcar (apagar lançamento) não é coberto pelo endpoint; sinalizado abaixo.
    const entries = Object.entries(pending)
      .filter(([, mark]) => mark.situation !== null)
      .map(([key, mark]) => {
        const [student, action] = key.split(':')
        return {
          studentId: student,
          actionId: action,
          situation: mark.situation as AssessmentSituation,
          ...(mark.situation === NOT_ASSESSED_SITUATION && { justification: mark.justification }),
        }
      })
    if (entries.length === 0) return true
    const affectedStudentIds = [...new Set(entries.map((entry) => entry.studentId))]
    return submitEntries(
      entries,
      affectedStudentIds,
      (count) => `${count} lançamento(s) salvo(s).`,
      () => setPending({}),
    )
  }

  // Salva antes de abrir o relatório, senão o PDF sairia sem o que acabou de ser marcado.
  const generateReport = async () => {
    if (pendingCount > 0 && !(await save())) return
    navigate(`/avaliacao/${studentId}/relatorio`)
  }

  const termOptions = useMemo(
    () => (termsQuery.data ?? []).map((term) => ({ value: term.id, label: term.label })),
    [termsQuery.data],
  )
  const studentOptions = useMemo(
    () =>
      (matrix?.students ?? []).map((student) => ({
        value: student.id,
        label: student.name,
      })),
    [matrix],
  )
  const currentStudentName = matrix?.students.find(
    (student) => student.id === studentId,
  )?.name
  const batchStudentNames = useMemo(
    () =>
      (matrix?.students ?? [])
        .filter((student) => batchStudentIds.includes(student.id))
        .map((student) => student.name),
    [matrix, batchStudentIds],
  )
  const isGridView = mode === 'grid' && !isBatchMode
  const notAssessedNoteOf = (action: string): string | undefined =>
    (isBatchMode ? batchPending[action]?.situation : situationOf(studentId, action)) ===
    NOT_ASSESSED_SITUATION
      ? isBatchMode
        ? batchPending[action]?.justification
        : justificationOf(studentId, action)
      : undefined

  return (
    <PageTransition>
      <PageContainer width="wide" className="pb-28 lg:pb-8">
        <Breadcrumb
          items={[
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: matrix?.classroomName ?? 'Turma', to: `/my-classrooms/${classroomId}` },
            {
              label: 'Avaliação BNCC',
              to: `/my-classrooms/${classroomId}/avaliacao`,
            },
            { label: 'Preencher' },
          ]}
        />

        <PageHeader
          title={
            isBatchMode
              ? `Avaliação em lote — ${batchStudentIds.length} aluno(s)`
              : preselectedStudentId && currentStudentName
                ? `Avaliação de ${currentStudentName}`
                : 'Avaliação por Campo de Experiência'
          }
          subtitle={
            isBatchMode
              ? `A situação marcada aqui é aplicada de uma vez a todos os alunos selecionados: ${batchStudentNames.join(', ')}.`
              : 'Toque em C, PC ou NC para cada ação. Deixar em branco significa que a etapa ainda não foi avaliada.'
          }
        />

        <div className="mb-5 flex flex-wrap gap-x-5 gap-y-1.5 rounded-lg border-soft border-chalk-dust bg-white px-4 py-3">
          {ASSESSMENT_SITUATIONS.map((situation) => (
            <div key={situation} className="flex items-center gap-2">
              <span className="flex h-6 w-8 items-center justify-center rounded border-soft border-chalk-dust bg-chalk text-2xs font-medium text-slate-dark">
                {situation}
              </span>
              <span className="text-xs text-slate-mid">
                {ASSESSMENT_SITUATION_LABELS[situation]}
              </span>
            </div>
          ))}
        </div>

        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Select
              label="Etapa"
              options={termOptions}
              value={termId}
              onChange={(event) => setTermId(event.target.value)}
            />
          </div>
          {/* Vindo do card de UM aluno, a troca de modo e de aluno não aparece. */}
          {mode === 'student' && !preselectedStudentId && !isBatchMode && (
            <div className="w-64">
              <Select
                label="Aluno"
                options={studentOptions}
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
              />
            </div>
          )}
        </div>

        {!preselectedStudentId && !isBatchMode && (
          <div className="mb-5">
            <Tabs
              tabs={[
                { key: 'grid', label: 'Turma toda' },
                { key: 'student', label: 'Por aluno' },
              ]}
              activeKey={mode}
              onChange={(key) => setMode(key as FillMode)}
            />
          </div>
        )}

        {matrixQuery.isLoading || termsQuery.isLoading || workspaceLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando a avaliação" />
          </div>
        ) : workspaceError || termsQuery.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Não foi possível carregar as etapas do ano letivo"
            description={
              termsQuery.error instanceof ApiError ? termsQuery.error.message : undefined
            }
            action={
              <Button size="sm" onClick={() => termsQuery.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : (termsQuery.data ?? []).length === 0 ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Nenhuma etapa cadastrada para este ano letivo"
            description="Peça ao Coordenador para configurar as etapas em Anos letivos antes de avaliar esta turma."
          />
        ) : matrixQuery.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Não foi possível carregar a avaliação"
            description={
              matrixQuery.error instanceof ApiError
                ? matrixQuery.error.message
                : undefined
            }
            action={
              <Button size="sm" onClick={() => matrixQuery.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : !matrix || matrix.fields.length === 0 ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Nenhuma ação cadastrada"
            description="O instrumento de avaliação da rede ainda não foi cadastrado."
          />
        ) : matrix.students.length === 0 ? (
          <EmptyState
            icon={<HiOutlineUser />}
            title="Nenhum aluno matriculado"
            description="Matricule alunos nesta turma para avaliá-los."
          />
        ) : (
          // Uma única rolagem lateral para todos os campos, para a coluna Ação ficar fixa enquanto se
          // percorre os alunos. O corte dos cantos usa overflow-clip: overflow-hidden viraria o
          // contêiner de referência do sticky e a coluna deixaria de fixar.
          <div className={cn(isGridView && 'overflow-x-auto')}>
            <div className={cn('flex flex-col gap-6', isGridView && 'w-max min-w-full')}>
              {matrix.fields.map((field) => (
                <section
                  key={field.experienceField}
                  className="overflow-clip rounded-xl border-soft border-chalk-dust bg-white"
                >
                  <div className="border-b border-chalk-dust">
                    <h2 className="sticky left-0 w-fit px-4 py-2.5 text-sm font-medium text-slate-dark">
                      {field.experienceField}
                    </h2>
                  </div>

                  {isGridView ? (
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-10 bg-chalk px-3 py-2 text-left text-2xs font-medium text-slate-soft uppercase">
                            <div className={ACTION_COLUMN_WIDTH}>Ação</div>
                          </th>
                          {matrix.students.map((student) => (
                            <th
                              key={student.id}
                              className="border-l border-chalk-dust px-2 py-2 text-center text-2xs font-medium text-slate-soft"
                            >
                              <div className={STUDENT_COLUMN_WIDTH}>{student.name}</div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-chalk-dust">
                        {field.actions.map((action, actionIndex) => (
                          <tr
                            key={action.id}
                            className={actionIndex % 2 === 1 ? 'bg-chalk' : 'bg-white'}
                          >
                            <td
                              className={cn(
                                'sticky left-0 z-10 px-3 py-2 text-xs text-slate-dark',
                                actionIndex % 2 === 1 ? 'bg-chalk' : 'bg-white',
                              )}
                            >
                              <div className={ACTION_COLUMN_WIDTH}>{action.text}</div>
                            </td>
                            {matrix.students.map((student) => (
                              <td
                                key={student.id}
                                className="border-l border-chalk-dust px-2 py-2"
                              >
                                <SituationPicker
                                  ariaLabel={`${student.name} — ${action.text}`}
                                  value={situationOf(student.id, action.id)}
                                  justification={justificationOf(student.id, action.id)}
                                  onChange={(situation) =>
                                    setSituation(student.id, action.id, situation)
                                  }
                                  onNotAssessed={() => openJustification(action, student)}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <ul className="divide-y divide-chalk-dust">
                      {field.actions.map((action, actionIndex) => (
                        <li
                          key={action.id}
                          className={cn(
                            'flex items-center gap-4 px-4 py-2.5',
                            actionIndex % 2 === 1 ? 'bg-chalk' : 'bg-white',
                          )}
                        >
                          <span className="flex-1 text-xs text-slate-dark">
                            {action.text}
                            {notAssessedNoteOf(action.id) && (
                              <span className="mt-0.5 block text-2xs text-slate-mid italic">
                                Não avaliado: {notAssessedNoteOf(action.id)}
                              </span>
                            )}
                          </span>
                          <SituationPicker
                            ariaLabel={action.text}
                            value={
                              isBatchMode
                                ? (batchPending[action.id]?.situation ?? undefined)
                                : situationOf(studentId, action.id)
                            }
                            justification={notAssessedNoteOf(action.id)}
                            onChange={(situation) =>
                              isBatchMode
                                ? setBatchSituation(action.id, situation)
                                : setSituation(studentId, action.id, situation)
                            }
                            onNotAssessed={() =>
                              openJustification(
                                action,
                                isBatchMode
                                  ? null
                                  : { id: studentId, name: currentStudentName ?? 'Aluno' },
                              )
                            }
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </div>
        )}

        <NotAssessedModal
          target={justificationTarget}
          onConfirm={applyJustification}
          onClear={() => applyJustification(null)}
          onClose={() => setJustificationTarget(null)}
        />

        <div className="bottom-nav-offset fixed inset-x-0 z-40 border-t border-chalk-dust bg-white/95 px-4 py-3 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 lg:mx-0 lg:max-w-none">
            <span className="text-sm text-slate-mid">
              {pendingCount > 0
                ? `${pendingCount} alteração(ões) não salva(s)`
                : 'Tudo salvo'}
            </span>
            <div className="flex gap-2">
              {!isBatchMode && mode === 'student' && studentId && (
                <Button
                  variant="secondary"
                  leftIcon={<HiOutlineDocumentArrowDown className="h-4 w-4" />}
                  onClick={generateReport}
                  disabled={isSaving}
                >
                  Gerar relatório em PDF
                </Button>
              )}
              <Button
                onClick={save}
                isLoading={isSaving}
                disabled={pendingCount === 0}
              >
                Salvar
              </Button>
            </div>
          </div>
        </div>
      </PageContainer>
    </PageTransition>
  )
}
