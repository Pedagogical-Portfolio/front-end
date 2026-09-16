import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineClipboardDocumentCheck, HiOutlinePlus } from 'react-icons/hi2'
import { Badge, Button, EmptyState } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useAuth } from '@/hooks/useAuth'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  listReportCycles,
  REPORT_CYCLE_TYPE_LABELS,
  REPORT_CYCLE_STATUS_LABELS,
  REPORT_CYCLE_STATUS_BADGE_VARIANT,
  type ReportCycle,
  type ReportCycleStatus,
} from '@/services/reportCyclesService'
import { listAcademicYears } from '@/services/academicYearsService'
import { formatDate } from '@/utils/format'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

const STATUS_OPTIONS = [
  { value: '', label: 'Todos os status' },
  { value: 'open', label: 'Abertos' },
  { value: 'closed', label: 'Encerrados' },
  { value: 'canceled', label: 'Cancelados' },
]

// Lista de CicloRelatorio — visível ao Diretor (cria) e ao Coordenador
// (acompanha); a distinção de RBAC é só o botão "Novo ciclo".
export function ReportCyclesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [status, setStatus] = useUrlState('status')
  const { sort, toggleSort } = useTableSort('createdAt')

  useEffect(() => {
    setPage(1)
  }, [status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['report-cycles', { page, pageSize, status, sort }],
    queryFn: () =>
      listReportCycles({
        page,
        pageSize,
        status: (status || undefined) as ReportCycleStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'lookup'],
    queryFn: () => listAcademicYears({ pageSize: LOOKUP_SIZE }),
  })
  const academicYearsData = academicYearsQuery.data?.data
  const yearById = useMemo(
    () => new Map((academicYearsData ?? []).map((item) => [item.id, item.year])),
    [academicYearsData],
  )

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0

  const columns: DataTableColumn<ReportCycle>[] = [
    {
      key: 'title',
      header: 'Ciclo',
      sortKey: 'title',
      render: (item) => (
        <div>
          <p className="font-medium text-slate-dark">{item.title}</p>
          <p className="text-xs text-slate-muted">
            {REPORT_CYCLE_TYPE_LABELS[item.type]} · Ciclo letivo {yearById.get(item.academicYearId) ?? '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Prazo',
      sortKey: 'dueDate',
      render: (item) => (
        <span className="text-slate-mid">
          {formatDate(item.startDate)} até {formatDate(item.dueDate)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <Badge variant={REPORT_CYCLE_STATUS_BADGE_VARIANT[item.status]}>
          {REPORT_CYCLE_STATUS_LABELS[item.status]}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" onClick={() => navigate(`/report-cycles/${item.id}`)}>
            Ver entregas
          </Button>
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Ciclos de Relatório"
          subtitle="Prazos de entrega de relatório pedagógico por turma."
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={STATUS_OPTIONS}
          action={
            user?.role === 'principal' ? (
              <Button
                leftIcon={<HiOutlinePlus className="h-4 w-4" />}
                onClick={() => navigate('/report-cycles/novo')}
              >
                Novo ciclo
              </Button>
            ) : undefined
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Não foi possível carregar os ciclos"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="ciclo(s)"
            isFiltered={Boolean(status)}
            emptyState={
              <EmptyState
                icon={<HiOutlineClipboardDocumentCheck />}
                title={status ? 'Nenhum ciclo encontrado' : 'Nenhum ciclo criado ainda'}
                description={
                  status
                    ? 'Ajuste o filtro de status.'
                    : user?.role === 'principal'
                      ? 'Crie o primeiro ciclo para começar a cobrar entregas dos professores.'
                      : 'O Diretor ainda não criou nenhum ciclo de relatório. Quando um ciclo existir, esta tela vai listar o prazo de entrega e o status (aberto, encerrado, cancelado) de cada um, para acompanhar se os professores estão entregando em dia.'
                }
              />
            }
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            sort={sort}
            onSortChange={toggleSort}
          />
        )}
      </PageContainer>
    </PageTransition>
  )
}
