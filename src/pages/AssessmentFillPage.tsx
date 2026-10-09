import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineClipboardDocumentCheck,
  HiOutlineDocumentArrowDown,
  HiOutlineUser,
} from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader, Select, Tabs } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { useValidatedSelection } from '@/hooks/useValidatedSelection'
import { useClassroomWorkspaceContext } from '@/hooks/useClassroomWorkspaceContext'
import { ApiError } from '@/services/apiClient'
import {
  fetchClassroomMatrix,
  listAcademicTerms,
  saveAssessmentEntries,
  ASSESSMENT_SITUATIONS,
  ASSESSMENT_SITUATION_LABELS,
  type AssessmentSituation,
} from '@/services/assessmentsService'
import { cn } from '@/utils/cn'

type FillMode = 'grid' | 'student'

function cellKey(studentId: string, actionId: string): string {
  return `${studentId}:${actionId}`
}

// Botõezinhos C / PC / NC. Seleção simples entre um conjunto pequeno e
// fixo — o documento não tem escala nem texto livre aqui. Clicar no código
// já marcado desmarca (volta a "etapa não avaliada"), que é como se apaga
// um lançamento errado sem precisar de um quarto código.
function SituationPicker({
  value,
  onChange,
  ariaLabel,
}: {
  value?: string
  onChange: (situation: AssessmentSituation | null) => void
  ariaLabel: string
}) {
  return (
    <div className="flex justify-center gap-0.5" role="group" aria-label={ariaLabel}>
      {ASSESSMENT_SITUATIONS.map((situation) => {
        const isActive = value === situation
        return (
          <button
            key={situation}
            type="button"
            aria-pressed={isActive}
            title={ASSESSMENT_SITUATION_LABELS[situation]}
            onClick={() => onChange(isActive ? null : situation)}
            className={cn(
              'h-7 w-9 cursor-pointer rounded border-soft text-2xs font-medium transition-colors',
              'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2',
              isActive
                // Fundo já é chalkboard — contorno na mesma cor ficaria
                // invisível; branco garante contraste nos dois estados.
                ? 'border-chalkboard bg-chalkboard text-white focus-visible:outline-white'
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

// Tela de preenchimento da avaliação por Campo de Experiência.
//
// Dois modos, porque os dois usos são reais: a GRADE (uma ação por linha,
// uma coluna por aluno) é o modo rápido — o professor avalia a turma toda
// numa ação de uma vez, que é como ele de fato observa; o modo POR ALUNO
// serve para revisar/ajustar uma criança específica antes de emitir o
// documento. São ~27 ações × N alunos por etapa, então abrir aluno por
// aluno como único caminho seria inviável na prática.
export function AssessmentFillPage() {
  const { classroomId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  // Vindo direto do card do aluno na turma (?studentId=...): abre já em
  // "Por aluno", com aquele aluno selecionado — sem isso, clicar num aluno
  // pra avaliar exigia abrir a tela e escolher ele de novo no seletor.
  const preselectedStudentId = searchParams.get('studentId')
  // Vindo de uma célula de etapa na tabela da turma (?termId=...): abre já
  // na etapa daquela célula — sem isso, o professor precisava abrir a
  // avaliação e trocar a etapa manualmente de novo.
  const preselectedTermId = searchParams.get('termId')
  // Vindo de "Selecionar vários" + "Avaliar selecionados" na turma
  // (?studentIds=a,b,c): modo de LOTE — marcar a situação de cada ação uma
  // vez só e aplicar a todos os alunos selecionados ao salvar. Sem isso, o
  // professor caía no formulário genérico de registro (Informativo/
  // Avaliativo) em vez de continuar no fluxo de avaliação BNCC que já
  // estava usando.
  const studentIdsParam = searchParams.get('studentIds')
  const batchStudentIds = useMemo(
    () => (studentIdsParam ? studentIdsParam.split(',').filter(Boolean) : []),
    [studentIdsParam],
  )
  const isBatchMode = batchStudentIds.length > 0

  const [mode, setMode] = useState<FillMode>(preselectedStudentId ? 'student' : 'grid')
  const [termId, setTermId] = useState(preselectedTermId ?? '')
  const [studentId, setStudentId] = useState(preselectedStudentId ?? '')
  // Alterações ainda não salvas, sobrepostas ao que veio do servidor.
  const [pending, setPending] = useState<Record<string, AssessmentSituation | null>>({})
  // Rascunho do modo de lote: uma situação por AÇÃO, sem aluno — não lê o
  // estado atual de ninguém (pode divergir entre os selecionados), porque
  // esta é uma ferramenta de "marcar pra todos de uma vez", não de revisão
  // individual.
  const [batchPending, setBatchPending] = useState<Record<string, AssessmentSituation | null>>({})
  const [isSaving, setIsSaving] = useState(false)

  // Ano letivo da TURMA (dado fixo, nunca inferido) — nunca deixa o
  // backend "adivinhar" o ciclo vigente por data. Antes esta tela chamava
  // listAcademicTerms() sem argumento, que caía num ciclo "vigente"
  // resolvido por data; enquanto o Ciclo Letivo estava sendo editado (ex.:
  // sem nenhum ciclo cobrindo hoje), a consulta falhava silenciosamente a
  // cada visita à tela, sem nenhuma mensagem clara pro professor.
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

  // Trocar de etapa descarta o rascunho: o que foi digitado pertence à
  // etapa anterior e salvá-lo na nova seria lançar na coluna errada.
  useEffect(() => {
    setPending({})
    setBatchPending({})
  }, [termId])

  const situationOf = (student: string, action: string): string | undefined => {
    const key = cellKey(student, action)
    if (key in pending) return pending[key] ?? undefined
    return matrix?.situations[key]
  }

  const setSituation = (
    student: string,
    action: string,
    situation: AssessmentSituation | null,
  ) => {
    setPending((current) => ({ ...current, [cellKey(student, action)]: situation }))
  }

  const pendingCount = isBatchMode ? Object.keys(batchPending).length : Object.keys(pending).length

  // Compartilhado entre o salvamento normal e o em lote — a única diferença
  // real entre os dois é como as `entries` são montadas (uma por célula vs.
  // uma por ação × cada aluno selecionado); chamada ao servidor, toast e
  // invalidação de cache são exatamente os mesmos nos dois casos.
  const submitEntries = async (
    entries: { studentId: string; actionId: string; situation: AssessmentSituation }[],
    affectedStudentIds: string[],
    successMessage: (count: number) => string,
    onSuccess: () => void,
  ) => {
    setIsSaving(true)
    try {
      const result = await saveAssessmentEntries(classroomId, { termId, entries })
      showToast({ message: successMessage(result.length), variant: 'success' })
      onSuccess()
      // Causa raiz do "salvei, mas o relatório não mostra": esta tela só
      // atualizava o próprio grid (matrixQuery) — a query do relatório
      // oficial (['official-report', studentId], usada em
      // OfficialReportPage/BulkOfficialReportPage) nunca era avisada de
      // que os dados mudaram. Sem essa invalidação, quem já tinha aberto o
      // relatório antes (mesmo antes de preencher, só pra ver o formato)
      // continuava vendo — e baixando — o retrato de antes do
      // preenchimento, mesmo depois de salvar de verdade.
      await Promise.all([
        matrixQuery.refetch(),
        ...affectedStudentIds.map((affectedStudentId) =>
          queryClient.invalidateQueries({
            queryKey: ['official-report', affectedStudentId],
          }),
        ),
      ])
    } catch (error) {
      showToast({
        message:
          error instanceof ApiError ? error.message : 'Não foi possível salvar.',
        variant: 'error',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const save = async () => {
    if (!matrix) return

    if (isBatchMode) {
      // Só ações de fato marcadas viram lançamento — e cada uma vira UM
      // lançamento por aluno selecionado (é o "aplicar a todos de uma vez").
      const entries = Object.entries(batchPending)
        .filter((entry): entry is [string, AssessmentSituation] => entry[1] !== null)
        .flatMap(([actionId, situation]) =>
          batchStudentIds.map((student) => ({ studentId: student, actionId, situation })),
        )
      if (entries.length === 0) return
      await submitEntries(
        entries,
        batchStudentIds,
        (count) => `${count} lançamento(s) salvo(s) para ${batchStudentIds.length} aluno(s).`,
        () => setBatchPending({}),
      )
      return
    }

    // Só situações de fato escolhidas vão para o servidor. Desmarcar uma
    // célula é um caso diferente (apagar lançamento) que o endpoint atual
    // não cobre — sinalizado abaixo em vez de fingir que funciona.
    const entries = Object.entries(pending)
      .filter((entry): entry is [string, AssessmentSituation] => entry[1] !== null)
      .map(([key, situation]) => {
        const [student, action] = key.split(':')
        return { studentId: student, actionId: action, situation }
      })
    if (entries.length === 0) return
    const affectedStudentIds = [...new Set(entries.map((entry) => entry.studentId))]
    await submitEntries(
      entries,
      affectedStudentIds,
      (count) => `${count} lançamento(s) salvo(s).`,
      () => setPending({}),
    )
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
  // Sem o seletor de aluno visível (veio direto do card de um aluno), o
  // nome precisa aparecer em algum lugar — senão não dá pra saber de quem
  // é a avaliação só olhando a tela.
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

        <header className="mb-5">
          <h1 className="text-title font-medium text-slate-dark">
            {isBatchMode
              ? `Avaliação em lote — ${batchStudentIds.length} aluno(s)`
              : preselectedStudentId && currentStudentName
                ? `Avaliação de ${currentStudentName}`
                : 'Avaliação por Campo de Experiência'}
          </h1>
          <p className="text-sm text-slate-mid">
            {isBatchMode
              ? `A situação marcada aqui é aplicada de uma vez a todos os alunos selecionados: ${batchStudentNames.join(', ')}.`
              : 'Toque em C, PC ou NC para cada ação. Deixar em branco significa que a etapa ainda não foi avaliada.'}
          </p>
        </header>

        {/* Legenda dos códigos — sem isso não fica claro o que cada letra
            significa pra quem está preenchendo pela primeira vez. */}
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
          {/* Sem aluno pré-selecionado (veio da turma toda ou de "Selecionar
              vários"), o professor pode trocar de modo e de aluno aqui. Já
              vindo do card de UM aluno específico (?studentId=), a tela é só
              a avaliação dele — trocar de modo ou de aluno nem deveria
              aparecer como opção, senão parece a mesma tela genérica de
              antes. */}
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
            title="Não foi possível carregar as etapas do ciclo letivo"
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
            title="Nenhuma etapa cadastrada para este ciclo letivo"
            description="Peça ao Coordenador para configurar as etapas em Ciclo Letivo antes de avaliar esta turma."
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
          <div className="flex flex-col gap-6">
            {matrix.fields.map((field) => (
              <section
                key={field.experienceField}
                className="overflow-hidden rounded-xl border-soft border-chalk-dust bg-white"
              >
                <h2 className="border-b border-chalk-dust px-4 py-2.5 text-sm font-medium text-slate-dark">
                  {field.experienceField}
                </h2>

                {mode === 'grid' && !isBatchMode ? (
                  // Rolagem horizontal: a turma pode ter 25+ colunas e
                  // espremer não deixaria nem o nome do aluno legível.
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-10 min-w-64 bg-chalk px-3 py-2 text-left text-2xs font-medium text-slate-soft uppercase">
                            Ação
                          </th>
                          {matrix.students.map((student) => (
                            <th
                              key={student.id}
                              className="min-w-28 border-l border-chalk-dust px-2 py-2 text-center text-2xs font-medium text-slate-soft"
                            >
                              {student.name}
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
                              className={`sticky left-0 z-10 px-3 py-2 text-xs text-slate-dark ${
                                actionIndex % 2 === 1 ? 'bg-chalk' : 'bg-white'
                              }`}
                            >
                              {action.text}
                            </td>
                            {matrix.students.map((student) => (
                              <td
                                key={student.id}
                                className="border-l border-chalk-dust px-2 py-2"
                              >
                                <SituationPicker
                                  ariaLabel={`${student.name} — ${action.text}`}
                                  value={situationOf(student.id, action.id)}
                                  onChange={(situation) =>
                                    setSituation(student.id, action.id, situation)
                                  }
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <ul className="divide-y divide-chalk-dust">
                    {field.actions.map((action, actionIndex) => (
                      <li
                        key={action.id}
                        className={`flex items-center gap-4 px-4 py-2.5 ${
                          actionIndex % 2 === 1 ? 'bg-chalk' : 'bg-white'
                        }`}
                      >
                        <span className="flex-1 text-xs text-slate-dark">
                          {action.text}
                        </span>
                        <SituationPicker
                          ariaLabel={action.text}
                          value={
                            isBatchMode
                              ? (batchPending[action.id] ?? undefined)
                              : situationOf(studentId, action.id)
                          }
                          onChange={(situation) =>
                            isBatchMode
                              ? setBatchPending((current) => ({
                                  ...current,
                                  [action.id]: situation,
                                }))
                              : setSituation(studentId, action.id, situation)
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}

        {/* Barra fixa no mobile, acima da bottom navigation — mesmo padrão
            das outras telas de formulário do Professor. */}
        <div className="bottom-nav-offset fixed inset-x-0 z-40 border-t border-chalk-dust bg-white/95 px-4 py-3 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 lg:px-0">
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
                  onClick={() => navigate(`/avaliacao/${studentId}/relatorio`)}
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
