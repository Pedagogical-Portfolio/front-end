import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArrowDownTray,
  HiOutlineArrowUturnLeft,
  HiOutlineCheckCircle,
  HiOutlineClipboardDocumentCheck,
  HiOutlineLockClosed,
  HiOutlinePencilSquare,
  HiOutlineXCircle,
} from 'react-icons/hi2'
import { Badge, Button, ConfirmDialog, EmptyState, PencilLoader, Select } from '@/components/ui'
import { Breadcrumb, PageContainer, PageHeader, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ReturnReasonModal } from '@/components/data/ReturnReasonModal'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { useReportSubmissionReview } from '@/hooks/useReportSubmissionReview'
import { ApiError } from '@/services/apiClient'
import {
  fetchReportCycle,
  toggleReportCycleStatus,
  type ReportCycleStatus,
  REPORT_CYCLE_TYPE_LABELS,
  REPORT_CYCLE_STATUS_LABELS,
  REPORT_CYCLE_STATUS_BADGE_VARIANT,
} from '@/services/reportCyclesService'
import {
  listReportSubmissions,
  downloadReportSubmissionFile,
  REPORT_SUBMISSION_STATUS_LABELS,
  REPORT_SUBMISSION_STATUS_BADGE_VARIANT,
  REPORT_SUBMISSION_TYPE_LABELS,
  type ReportSubmission,
  type ReportSubmissionStatus,
} from '@/services/reportSubmissionsService'
import { listTeachers } from '@/services/teachersService'
import { listClassrooms } from '@/services/classroomsService'
import { formatDate } from '@/utils/format'
import { isPastDueDate } from '@/utils/schoolDate'

const LOOKUP_SIZE = 100
const DEFAULT_PAGE_SIZE = 20

const SUBMISSION_STATUS_OPTIONS = [
  { value: '', label: 'Todos os status' },
  { value: 'pending', label: 'Pendente' },
  { value: 'submitted', label: 'Entregue' },
  { value: 'in_review', label: 'Em revisão' },
  { value: 'returned', label: 'Devolvido' },
  { value: 'approved', label: 'Aprovado' },
]

const REVIEWABLE_STATUSES = new Set(['submitted', 'in_review'])

export function ReportCycleDetailPage() {
  const { cycleId = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [pendingStatus, setPendingStatus] = useState<ReportCycleStatus | null>(null)
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [status, setStatus] = useUrlState('status')
  const { sort, toggleSort } = useTableSort('createdAt')

  useEffect(() => {
    setPage(1)
  }, [status, sort.key, sort.direction, pageSize, setPage])

  const cycleQuery = useQuery({
    queryKey: ['report-cycles', cycleId],
    queryFn: () => fetchReportCycle(cycleId),
    enabled: Boolean(cycleId),
  })

  const submissionsQuery = useQuery({
    queryKey: ['report-submissions', { reportCycleId: cycleId, page, pageSize, status, sort }],
    queryFn: () =>
      listReportSubmissions({
        reportCycleId: cycleId,
        page,
        pageSize,
        status: (status || undefined) as ReportSubmissionStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
    enabled: Boolean(cycleId),
  })

  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })

  const teacherNameById = useMemo(
    () => new Map((teachersQuery.data?.data ?? []).map((item) => [item.id, item.name])),
    [teachersQuery.data],
  )
  const classroomNameById = useMemo(
    () => new Map((classroomsQuery.data?.data ?? []).map((item) => [item.id, item.name])),
    [classroomsQuery.data],
  )

  const { approveMutation, returnMutation, returningId, setReturningId } =
    useReportSubmissionReview(['report-submissions', { reportCycleId: cycleId }])

  const statusMutation = useMutation({
    mutationFn: (status: ReportCycleStatus) => toggleReportCycleStatus(cycleId, status),
    onSuccess: (_result, status) => {
      showToast({
        message:
          status === 'open'
            ? 'Entregas reabertas.'
            : status === 'closed'
              ? 'Entregas encerradas.'
              : 'Entregas canceladas.',
        variant: 'success',
      })
      setPendingStatus(null)
      queryClient.invalidateQueries({ queryKey: ['report-cycles'] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível mudar o status.',
        variant: 'error',
      }),
  })

  const submissions = submissionsQuery.data?.data ?? []
  const cycle = cycleQuery.data
  // "Atrasado" = ainda 'pending' depois do prazo; devolvido já entregou uma vez.
  const isCycleLate = Boolean(cycle && isPastDueDate(cycle.dueDate))

  const columns: DataTableColumn<ReportSubmission>[] = [
    {
      key: 'teacher',
      header: 'Professor',
      render: (item) => (
        <div>
          <p className="font-medium text-slate-dark">
            {teacherNameById.get(item.teacherId) ?? 'Professor'}
          </p>
          <p className="text-xs text-slate-muted">
            {classroomNameById.get(item.classroomId) ?? 'Turma'}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Bloco',
      render: (item) => <Badge variant="tag">{REPORT_SUBMISSION_TYPE_LABELS[item.type]}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => {
        const isLate = isCycleLate && item.status === 'pending'
        return (
          <div className="flex flex-col gap-1">
            <Badge variant={isLate ? 'danger' : REPORT_SUBMISSION_STATUS_BADGE_VARIANT[item.status]}>
              {isLate ? 'Atrasado' : REPORT_SUBMISSION_STATUS_LABELS[item.status]}
            </Badge>
            {item.status === 'returned' && item.returnReason && (
              <span className="text-xs text-slate-muted">{item.returnReason}</span>
            )}
            {item.reviewedByName && item.reviewedAt && (
              <span className="text-xs text-slate-muted">
                {item.status === 'returned' ? 'Devolvido' : 'Aprovado'} por{' '}
                {item.reviewedByName} em {formatDate(item.reviewedAt)}
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: 'file',
      header: 'Arquivo',
      render: (item) =>
        item.fileName ? (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => downloadReportSubmissionFile(item.id, item.fileName!)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-chalkboard transition-colors hover:text-chalkboard-light"
            >
              <HiOutlineArrowDownTray className="h-4 w-4" />
              {item.fileName}
            </button>
            {item.teacherNotes && (
              <p className="text-xs text-slate-muted">"{item.teacherNotes}"</p>
            )}
          </div>
        ) : (
          <span className="text-slate-muted">—</span>
        ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) =>
        REVIEWABLE_STATUSES.has(item.status) ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReturningId(item.id)}
            >
              Devolver
            </Button>
            <Button
              size="sm"
              leftIcon={<HiOutlineCheckCircle className="h-4 w-4" />}
              isLoading={approveMutation.isPending && approveMutation.variables === item.id}
              onClick={() => approveMutation.mutate(item.id)}
            >
              Aprovar
            </Button>
          </div>
        ) : null,
    },
  ]

  if (cycleQuery.isLoading) {
    return (
      <PageContainer width="wide">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando a etapa" />
        </div>
      </PageContainer>
    )
  }

  if (cycleQuery.isError || !cycle) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineClipboardDocumentCheck />}
          title="Etapa não encontrada"
          action={<Button size="sm" onClick={() => navigate('/report-cycles')}>Voltar</Button>}
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="wide">
        <Breadcrumb
          items={[{ label: 'Relatórios', to: '/report-cycles' }, { label: cycle.title }]}
        />

        <PageHeader
          title={cycle.title}
          subtitle={
            <>
              <span className="mt-1 flex flex-wrap items-center gap-2">
                <span>
                  {REPORT_CYCLE_TYPE_LABELS[cycle.type]} · {formatDate(cycle.startDate)} até{' '}
                  {formatDate(cycle.dueDate)}
                </span>
                <Badge variant={REPORT_CYCLE_STATUS_BADGE_VARIANT[cycle.status]}>
                  {REPORT_CYCLE_STATUS_LABELS[cycle.status]}
                </Badge>
              </span>
              {cycle.description && <span className="mt-2 block">{cycle.description}</span>}
            </>
          }
          actions={
            user?.role === 'principal' &&
            (cycle.status === 'open' ? (
              <>
                <Button
                  variant="secondary"
                  leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
                  onClick={() => navigate(`/report-cycles/${cycle.id}/editar`)}
                >
                  Editar
                </Button>
                <Button
                  variant="secondary"
                  leftIcon={<HiOutlineLockClosed className="h-4 w-4" />}
                  onClick={() => setPendingStatus('closed')}
                >
                  Encerrar entregas
                </Button>
                <Button
                  variant="danger-outline"
                  leftIcon={<HiOutlineXCircle className="h-4 w-4" />}
                  onClick={() => setPendingStatus('canceled')}
                >
                  Cancelar entregas
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                leftIcon={<HiOutlineArrowUturnLeft className="h-4 w-4" />}
                onClick={() => setPendingStatus('open')}
              >
                Reabrir entregas
              </Button>
            ))
          }
        />

        <div className="mb-4 sm:w-56">
          <Select
            label="Status"
            options={SUBMISSION_STATUS_OPTIONS}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          />
        </div>

        {submissionsQuery.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Não foi possível carregar as entregas"
            description={
              submissionsQuery.error instanceof ApiError ? submissionsQuery.error.message : undefined
            }
            action={<Button size="sm" onClick={() => submissionsQuery.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={submissions}
            getRowKey={(item) => item.id}
            isLoading={submissionsQuery.isLoading}
            itemNoun="entrega(s)"
            isFiltered={Boolean(status)}
            emptyState={
              <EmptyState
                icon={<HiOutlineClipboardDocumentCheck />}
                title={status ? 'Nenhuma entrega com este status' : 'Nenhuma entrega nesta etapa'}
                description={
                  status
                    ? 'Ajuste o filtro de status.'
                    : 'Nenhum professor tinha turma vigente no ano letivo escolhido.'
                }
              />
            }
            page={page}
            pageSize={pageSize}
            total={submissionsQuery.data?.meta.total ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            sort={sort}
            onSortChange={toggleSort}
          />
        )}

        <ReturnReasonModal
          isOpen={returningId !== null}
          onClose={() => setReturningId(null)}
          isLoading={returnMutation.isPending}
          onConfirm={(reason) => {
            if (returningId) returnMutation.mutate({ id: returningId, reason })
          }}
        />

        <ConfirmDialog
          isOpen={pendingStatus !== null}
          title={
            pendingStatus === 'closed'
              ? 'Encerrar entregas'
              : pendingStatus === 'canceled'
                ? 'Cancelar entregas'
                : 'Reabrir entregas'
          }
          description={
            pendingStatus === 'closed'
              ? 'Os professores continuam podendo ver as próprias entregas, mas esta etapa sai da lista de etapas em aberto. As datas da etapa no ano letivo não mudam.'
              : pendingStatus === 'canceled'
                ? 'As entregas desta etapa deixam de valer. As datas da etapa no ano letivo não mudam. Esta ação pode ser desfeita reabrindo as entregas depois, se for engano.'
                : 'As entregas desta etapa voltam a valer como abertas.'
          }
          confirmLabel={
            pendingStatus === 'closed'
              ? 'Encerrar'
              : pendingStatus === 'canceled'
                ? 'Cancelar entregas'
                : 'Reabrir'
          }
          tone={pendingStatus === 'canceled' ? 'danger' : 'primary'}
          isLoading={statusMutation.isPending}
          onConfirm={() => {
            if (pendingStatus) statusMutation.mutate(pendingStatus)
          }}
          onClose={() => setPendingStatus(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
