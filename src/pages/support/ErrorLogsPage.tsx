import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineExclamationTriangle } from 'react-icons/hi2'
import { Badge, Button, EmptyState } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import { listErrorLogs, toggleErrorLogStatus, type ErrorLog } from '@/services/supportService'
import { formatDate } from '@/utils/format'

const DEFAULT_PAGE_SIZE = 20

const SEVERITY_OPTIONS = [
  { value: '', label: 'Todas as severidades' },
  { value: 'error', label: 'Erro' },
  { value: 'warning', label: 'Alerta' },
  { value: 'fatal', label: 'Fatal' },
]

export function ErrorLogsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [severity, setSeverity] = useUrlState('severity')
  const { sort, toggleSort } = useTableSort('createdAt')

  useEffect(() => {
    setPage(1)
  }, [severity, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['error-logs', { page, pageSize, severity, sort }],
    queryFn: () =>
      listErrorLogs({
        page,
        pageSize,
        severity: severity || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const statusMutation = useMutation({
    mutationFn: (item: ErrorLog) =>
      toggleErrorLogStatus(item.id, item.status === 'open' ? 'closed' : 'open'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'open' ? 'Ticket fechado.' : 'Ticket reaberto.',
        variant: 'success',
      })
      queryClient.invalidateQueries({ queryKey: ['error-logs'] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível alterar o status.',
        variant: 'error',
      }),
  })

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0

  const columns: DataTableColumn<ErrorLog>[] = [
    {
      key: 'message',
      header: 'Mensagem',
      render: (item) => <span className="font-medium text-slate-dark">{item.message}</span>,
    },
    {
      key: 'origin',
      header: 'Origem',
      render: (item) => <span className="font-mono text-xs text-slate-mid">{item.origin}</span>,
    },
    {
      key: 'severity',
      header: 'Severidade',
      sortKey: 'severity',
      render: (item) => (
        <Badge variant={item.severity === 'error' || item.severity === 'fatal' ? 'danger' : 'highlight'}>
          {item.severity}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Ticket',
      sortKey: 'status',
      render: (item) => (
        <Badge variant={item.status === 'open' ? 'danger' : 'success'}>
          {item.status === 'open' ? 'Aberto' : 'Fechado'}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Data',
      sortKey: 'createdAt',
      render: (item) => <span className="text-slate-mid">{formatDate(item.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            isLoading={statusMutation.isPending && statusMutation.variables?.id === item.id}
            onClick={() => statusMutation.mutate(item)}
          >
            {item.status === 'open' ? 'Fechar' : 'Reabrir'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Erros"
          subtitle="Incidentes de aplicação (5xx) em todas as escolas."
          statusValue={severity}
          onStatusChange={setSeverity}
          statusOptions={SEVERITY_OPTIONS}
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineExclamationTriangle />}
            title="Não foi possível carregar os erros"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="erro(s)"
            isFiltered={Boolean(severity)}
            emptyState={
              <EmptyState
                icon={<HiOutlineExclamationTriangle />}
                title="Nenhum erro registrado"
                description={severity ? 'Ajuste o filtro de severidade.' : 'Nenhum incidente até agora.'}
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
