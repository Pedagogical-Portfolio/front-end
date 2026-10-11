import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineDocumentMagnifyingGlass } from 'react-icons/hi2'
import { Badge, Button, EmptyState } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import { listAuditLogs, type AuditLog } from '@/services/supportService'
import { formatDate } from '@/utils/format'

const DEFAULT_PAGE_SIZE = 20

const ENTITY_OPTIONS = [
  { value: '', label: 'Todas as entidades' },
  { value: 'Student', label: 'Aluno' },
  { value: 'Classroom', label: 'Turma' },
  { value: 'AcademicYear', label: 'Ano letivo' },
  { value: 'Enrollment', label: 'Matrícula' },
  { value: 'GuardianLink', label: 'Vínculo responsável' },
  { value: 'TeacherAssignment', label: 'Professor da turma' },
  { value: 'User', label: 'Conta' },
  { value: 'School', label: 'Escola' },
  { value: 'Announcement', label: 'Comunicado' },
  { value: 'Invite', label: 'Convite' },
  { value: 'ErrorLog', label: 'Log de erro' },
]

const ENTITY_LABEL = new Map(
  ENTITY_OPTIONS.filter((option) => option.value).map((option) => [option.value, option.label]),
)

export function AuditLogsPage() {
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [actionInput, setActionInput] = useUrlState('action')
  const [entity, setEntity] = useUrlState('entity')
  const { sort, toggleSort } = useTableSort('createdAt')

  const action = useDebouncedValue(actionInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [action, entity, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['audit-logs', { page, pageSize, action, entity, sort }],
    queryFn: () =>
      listAuditLogs({
        page,
        pageSize,
        action: action || undefined,
        entity: entity || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(action || entity)

  const columns: DataTableColumn<AuditLog>[] = [
    {
      key: 'action',
      header: 'Ação',
      sortKey: 'action',
      render: (item) => <Badge variant="tag">{item.action}</Badge>,
    },
    {
      key: 'entity',
      header: 'Entidade',
      render: (item) => (
        <span className="text-slate-mid">
          {ENTITY_LABEL.get(item.affectedEntity) ?? item.affectedEntity}
        </span>
      ),
    },
    {
      key: 'summary',
      header: 'Resumo',
      render: (item) => <span className="text-slate-mid">{item.changeSummary ?? '—'}</span>,
    },
    {
      key: 'createdAt',
      header: 'Data',
      sortKey: 'createdAt',
      render: (item) => <span className="text-slate-mid">{formatDate(item.createdAt)}</span>,
    },
    {
      key: 'requestId',
      header: 'Código',
      render: (item) => (
        <span className="font-mono text-xs text-slate-muted">{item.requestId.slice(0, 8)}</span>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Auditoria"
          subtitle="Trilha de ações de escrita em todas as escolas."
          searchValue={actionInput}
          onSearchChange={setActionInput}
          searchPlaceholder="Filtrar por ação (ex.: Student.create)…"
          statusValue={entity}
          onStatusChange={setEntity}
          statusOptions={ENTITY_OPTIONS}
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineDocumentMagnifyingGlass />}
            title="Não foi possível carregar a auditoria"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="registro(s)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineDocumentMagnifyingGlass />}
                title="Nenhum registro de auditoria"
                description={isFiltered ? 'Ajuste os filtros.' : 'Ainda não há ações registradas.'}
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
