import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineClipboardDocumentCheck } from 'react-icons/hi2'
import { Badge, Button, EmptyState } from '@/components/ui'
import { PageContainer, PageHeader, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useUrlNumberState } from '@/hooks/useUrlState'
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
import { ReportsTabs } from './ReportsTabs'
import { formatDate } from '@/utils/format'
import { ALL_STATUSES, useStatusFilter } from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

const STATUS_OPTIONS = [
  { value: 'open', label: 'Abertos' },
  { value: 'closed', label: 'Encerrados' },
  { value: 'canceled', label: 'Cancelados' },
  { value: ALL_STATUSES, label: 'Todos' },
]

export function ReportCyclesPage() {
  const navigate = useNavigate()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  // Ciclo "ativo" é o aberto: é o que abre por padrão.
  const { status, setStatus, apiStatus } = useStatusFilter('open')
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
        status: apiStatus as ReportCycleStatus | undefined,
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
            {REPORT_CYCLE_TYPE_LABELS[item.type]} · Ano letivo {yearById.get(item.academicYearId) ?? '—'}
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
        <PageHeader isMenuPage
          title="Relatórios"
          subtitle="Cada etapa do ano letivo gera um ciclo, com o prazo de entrega dos professores."
        />

        <ReportsTabs active="cycles" />

        <ListToolbar
          isSection
          title="Ciclos"
          subtitle="Prazos de entrega por etapa."
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={STATUS_OPTIONS}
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
                title={status ? 'Nenhum ciclo encontrado' : 'Nenhum ciclo ainda'}
                description={
                  status
                    ? 'Ajuste o filtro de status.'
                    : 'O ciclo de relatório nasce sozinho junto com cada Etapa do ano letivo. Crie (ou confira) o ano letivo e suas etapas para os ciclos de relatório aparecerem aqui.'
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
