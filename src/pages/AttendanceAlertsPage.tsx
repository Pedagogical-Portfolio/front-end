import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineExclamationTriangle } from 'react-icons/hi2'
import { Badge, Button, EmptyState } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useUrlNumberState } from '@/hooks/useUrlState'
import { ALL_STATUSES, useStatusFilter } from '@/hooks/useStatusFilter'
import { ApiError } from '@/services/apiClient'
import {
  ATTENDANCE_ALERT_TYPE_LABELS,
  listAttendanceAlerts,
  type AttendanceAlert,
  type AttendanceAlertStatus,
} from '@/services/attendanceAlertsService'
import { formatDate } from '@/utils/format'

const DEFAULT_PAGE_SIZE = 20

const STATUS_OPTIONS = [
  { value: 'active', label: 'Ativos' },
  { value: 'resolved', label: 'Encerrados' },
  { value: ALL_STATUSES, label: 'Todos' },
]

function periodOf(alert: AttendanceAlert): string {
  return alert.type === 'consecutive_absences'
    ? `de ${formatDate(alert.anchorDate)} a ${formatDate(alert.lastAbsenceDate)}`
    : `na ${alert.termLabel}`
}

// O alerta é calculado a partir da frequência: some da lista de ativos sozinho quando a chamada é corrigida.
export function AttendanceAlertsPage() {
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const { status, setStatus, apiStatus } = useStatusFilter('active')

  useEffect(() => {
    setPage(1)
  }, [status, pageSize, setPage])

  const query = useQuery({
    queryKey: ['attendance-alerts', { page, pageSize, status }],
    queryFn: () =>
      listAttendanceAlerts({
        page,
        pageSize,
        status: apiStatus as AttendanceAlertStatus | undefined,
      }),
  })

  const columns: DataTableColumn<AttendanceAlert>[] = [
    {
      key: 'student',
      header: 'Aluno',
      render: (item) => (
        <div>
          <p className="font-medium text-slate-dark">{item.studentName}</p>
          <p className="text-xs text-slate-muted">{item.classroomName}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Situação',
      render: (item) => (
        <Badge variant={item.status === 'active' ? 'danger' : 'neutral'}>
          {ATTENDANCE_ALERT_TYPE_LABELS[item.type]}
        </Badge>
      ),
    },
    {
      key: 'absences',
      header: 'Faltas',
      render: (item) => (
        <div>
          <p className="text-slate-dark">{item.absenceCount} faltas</p>
          <p className="text-xs text-slate-muted">{periodOf(item)}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contato',
      render: (item) =>
        item.contactPhone ? (
          <a
            href={`tel:${item.contactPhone.replace(/\D/g, '')}`}
            className="text-chalkboard underline hover:text-chalkboard-dark"
          >
            {item.contactPhone}
          </a>
        ) : (
          <span className="text-sm text-slate-muted">Sem número de contato</span>
        ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Alertas de faltas"
          subtitle="Alunos com muitas faltas seguidas ou acumuladas na etapa. Ligue para a família."
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={STATUS_OPTIONS}
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineExclamationTriangle />}
            title="Não foi possível carregar os alertas"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={
              <Button size="sm" onClick={() => query.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={columns}
            items={query.data?.data ?? []}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="alerta(s)"
            isFiltered={status !== 'active'}
            emptyState={
              <EmptyState
                icon={<HiOutlineExclamationTriangle />}
                title={status === 'active' ? 'Nenhum alerta de faltas' : 'Nenhum alerta encontrado'}
                description={
                  status === 'active'
                    ? 'Quando um aluno tiver muitas faltas seguidas ou acumuladas na etapa, ele aparece aqui.'
                    : 'Ajuste o filtro de situação.'
                }
              />
            }
            page={page}
            pageSize={pageSize}
            total={query.data?.meta.total ?? 0}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </PageContainer>
    </PageTransition>
  )
}
