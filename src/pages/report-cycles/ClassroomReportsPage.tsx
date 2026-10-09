import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  HiOutlineArrowDownTray,
  HiOutlineCheckCircle,
  HiOutlineChevronDown,
  HiOutlineRectangleStack,
} from 'react-icons/hi2'
import { Badge, Button, Card, EmptyState, PencilLoader } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { ReturnReasonModal } from '@/components/data/ReturnReasonModal'
import { useReportSubmissionReview } from '@/hooks/useReportSubmissionReview'
import { ApiError } from '@/services/apiClient'
import { fetchAllPages } from '@/services/fetchAllPages'
import { listClassrooms } from '@/services/classroomsService'
import { listTeachers } from '@/services/teachersService'
import { listReportCycles } from '@/services/reportCyclesService'
import {
  listReportSubmissions,
  downloadReportSubmissionFile,
  REPORT_SUBMISSION_STATUS_LABELS,
  REPORT_SUBMISSION_STATUS_BADGE_VARIANT,
  REPORT_SUBMISSION_TYPE_LABELS,
  type ReportSubmission,
} from '@/services/reportSubmissionsService'
import { formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'

const LOOKUP_SIZE = 100
const REVIEWABLE_STATUSES = new Set(['submitted', 'in_review'])

interface ClassroomGroup {
  classroomId: string
  classroomName: string
  teacherName: string
  submissions: ReportSubmission[]
}

// Turma primeiro, etapa dentro dela — não o contrário. Antes disso só
// existia a visão por ciclo (ReportCycleDetailPage, uma etapa de cada vez,
// achatada por professor/turma); esta tela mostra, batendo o olho, quais
// turmas/professores já têm relatório pronto/pendente em CADA etapa. Sem
// endpoint novo: agrupa no cliente as mesmas entregas que já existem.
export function ClassroomReportsPage() {
  // Recolhida por padrão (item 2 do pedido de ajustes) — com muitas turmas,
  // mostrar todos os bimestres de cada uma de cara vira uma lista gigante,
  // impossível de escanear.
  const [expandedClassroomIds, setExpandedClassroomIds] = useState<Set<string>>(new Set())
  const toggleExpanded = (classroomId: string) => {
    setExpandedClassroomIds((current) => {
      const next = new Set(current)
      if (next.has(classroomId)) next.delete(classroomId)
      else next.add(classroomId)
      return next
    })
  }

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
  })
  const cyclesQuery = useQuery({
    queryKey: ['report-cycles', 'lookup'],
    queryFn: () => listReportCycles({ pageSize: LOOKUP_SIZE }),
  })
  // A escola inteira, não uma etapa só — pode passar de 100 entregas
  // (várias etapas × várias turmas), daí fetchAllPages em vez do padrão de
  // lookup de página única já usado alhures.
  const submissionsQuery = useQuery({
    queryKey: ['report-submissions', 'all'],
    queryFn: () => fetchAllPages((page, pageSize) => listReportSubmissions({ page, pageSize })),
  })

  const { approveMutation, returnMutation, returningId, setReturningId } =
    useReportSubmissionReview(['report-submissions'])

  const classroomNameById = useMemo(
    () => new Map((classroomsQuery.data?.data ?? []).map((item) => [item.id, item.name])),
    [classroomsQuery.data],
  )
  const teacherNameById = useMemo(
    () => new Map((teachersQuery.data?.data ?? []).map((item) => [item.id, item.name])),
    [teachersQuery.data],
  )
  const cycleById = useMemo(
    () => new Map((cyclesQuery.data?.data ?? []).map((item) => [item.id, item])),
    [cyclesQuery.data],
  )

  const groups = useMemo<ClassroomGroup[]>(() => {
    const submissions = submissionsQuery.data?.items ?? []
    const byClassroom = new Map<string, ReportSubmission[]>()
    for (const submission of submissions) {
      const list = byClassroom.get(submission.classroomId) ?? []
      list.push(submission)
      byClassroom.set(submission.classroomId, list)
    }

    return [...byClassroom.entries()]
      .map(([classroomId, items]) => ({
        classroomId,
        classroomName: classroomNameById.get(classroomId) ?? 'Turma',
        teacherName: teacherNameById.get(items[0]?.teacherId ?? '') ?? 'Professor',
        // Mais recente primeiro (mesma ordem de "o que precisa de atenção
        // agora" — a etapa mais nova é a que mais provavelmente ainda está
        // em aberto).
        submissions: [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      }))
      .sort((a, b) => a.classroomName.localeCompare(b.classroomName, 'pt-BR'))
  }, [submissionsQuery.data, classroomNameById, teacherNameById])

  const isLoading =
    classroomsQuery.isLoading ||
    teachersQuery.isLoading ||
    cyclesQuery.isLoading ||
    submissionsQuery.isLoading
  const isError =
    classroomsQuery.isError || teachersQuery.isError || cyclesQuery.isError || submissionsQuery.isError

  return (
    <PageTransition>
      <PageContainer width="wide">
        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Relatórios</h1>
          <p className="text-sm text-slate-mid">
            Relatórios de cada turma, por etapa — aprove ou devolva direto daqui.
          </p>
        </header>

        {isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Reunindo os relatórios" />
          </div>
        ) : isError ? (
          <EmptyState
            icon={<HiOutlineRectangleStack />}
            title="Não foi possível carregar os relatórios"
            description={
              submissionsQuery.error instanceof ApiError ? submissionsQuery.error.message : undefined
            }
          />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={<HiOutlineRectangleStack />}
            title="Nenhum relatório ainda"
            description="Quando o Diretor abrir um ciclo de relatório, as entregas de cada turma aparecem aqui."
          />
        ) : (
          <div className="flex flex-col gap-4">
            {groups.map((group) => {
              const isExpanded = expandedClassroomIds.has(group.classroomId)
              const pendingCount = group.submissions.filter((submission) =>
                REVIEWABLE_STATUSES.has(submission.status),
              ).length
              return (
                <Card key={group.classroomId} padding="none">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(group.classroomId)}
                    aria-expanded={isExpanded}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
                  >
                    {/* Turma + professor no mesmo bloco, não "professor
                        solto à direita" — junto dá pra bater o olho e já
                        saber qual turma é qual mesmo com nomes parecidos
                        (ex.: "Jardim I"/"Jardim II"). */}
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-chalkboard-bg text-lg text-chalkboard">
                        <HiOutlineRectangleStack />
                      </span>
                      <span className="min-w-0">
                        <p className="truncate text-base font-medium text-slate-dark">
                          {group.classroomName}
                        </p>
                        <p className="truncate text-sm text-slate-mid">{group.teacherName}</p>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      {pendingCount > 0 && (
                        <Badge variant="highlight">{pendingCount} pendente(s)</Badge>
                      )}
                      <HiOutlineChevronDown
                        className={cn(
                          'h-5 w-5 text-slate-soft transition-transform',
                          isExpanded && 'rotate-180',
                        )}
                      />
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="flex flex-col divide-y divide-chalk-dust border-t border-chalk-dust px-4">
                      {group.submissions.map((submission) => {
                        const cycle = cycleById.get(submission.reportCycleId)
                        return (
                          <div
                            key={submission.id}
                            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                {/* 3 blocos por ciclo agora (item 1 do
                                    pedido de ajustes) — o tipo precisa
                                    aparecer, senão as 3 linhas ficam
                                    idênticas na aparência. */}
                                <p className="flex items-center gap-2 font-medium text-slate-dark">
                                  {cycle?.title ?? 'Ciclo de relatório'}
                                  <Badge variant="tag">
                                    {REPORT_SUBMISSION_TYPE_LABELS[submission.type]}
                                  </Badge>
                                </p>
                                {cycle && (
                                  <p className="text-xs text-slate-muted">
                                    Prazo: {formatDate(cycle.dueDate)}
                                  </p>
                                )}
                              </div>
                              <Badge variant={REPORT_SUBMISSION_STATUS_BADGE_VARIANT[submission.status]}>
                                {REPORT_SUBMISSION_STATUS_LABELS[submission.status]}
                              </Badge>
                            </div>

                            {submission.status === 'returned' && submission.returnReason && (
                              <p className="text-xs text-crayon-red">{submission.returnReason}</p>
                            )}

                            {submission.fileName && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadReportSubmissionFile(submission.id, submission.fileName!)
                                }
                                className="inline-flex w-fit cursor-pointer items-center gap-1.5 text-sm text-chalkboard transition-colors hover:text-chalkboard-light"
                              >
                                <HiOutlineArrowDownTray className="h-4 w-4" />
                                {submission.fileName}
                              </button>
                            )}

                            {REVIEWABLE_STATUSES.has(submission.status) && (
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setReturningId(submission.id)}
                                >
                                  Devolver
                                </Button>
                                <Button
                                  size="sm"
                                  leftIcon={<HiOutlineCheckCircle className="h-4 w-4" />}
                                  isLoading={
                                    approveMutation.isPending &&
                                    approveMutation.variables === submission.id
                                  }
                                  onClick={() => approveMutation.mutate(submission.id)}
                                >
                                  Aprovar
                                </Button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}

        <ReturnReasonModal
          isOpen={returningId !== null}
          onClose={() => setReturningId(null)}
          isLoading={returnMutation.isPending}
          onConfirm={(reason) => {
            if (returningId) returnMutation.mutate({ id: returningId, reason })
          }}
        />
      </PageContainer>
    </PageTransition>
  )
}
