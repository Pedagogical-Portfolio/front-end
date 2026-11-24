import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineKey, HiOutlineUsers } from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PasswordResetDialog,
  Select,
  StatusDot,
} from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { useAuth } from '@/hooks/useAuth'
import {
  MASCULINE_STATUS_LABELS,
  statusFilterOptions,
  useStatusFilter,
} from '@/hooks/useStatusFilter'
import { ApiError } from '@/services/apiClient'
import { ROLE_LABELS, type UserRole } from '@/services/authService'
import {
  listSupportUsers,
  resetSupportUserPassword,
  type SupportUser,
} from '@/services/supportService'

const DEFAULT_PAGE_SIZE = 20

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Todos os perfis' },
  ...(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => ({
    value: role,
    label: ROLE_LABELS[role],
  })),
]

export function SupportUsersPage() {
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const [role, setRole] = useUrlState('role')
  const { sort, toggleSort } = useTableSort('name')
  const [resetting, setResetting] = useState<SupportUser | null>(null)
  const { user } = useAuth()

  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, role, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['support-users', { page, pageSize, search, status, role, sort }],
    queryFn: () =>
      listSupportUsers({
        page,
        pageSize,
        search: search || undefined,
        status: apiStatus,
        role: role || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(search) || Boolean(role) || !statusIsDefault

  const columns: DataTableColumn<SupportUser>[] = [
    {
      key: 'name',
      header: 'Usuário',
      sortKey: 'name',
      render: (item) => (
        <span className="inline-flex items-center gap-3">
          <Avatar name={item.name} size="sm" />
          <span className="flex flex-col">
            <span className="font-medium text-slate-dark">{item.name}</span>
            <span className="text-xs text-slate-mid">{item.email}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Perfil',
      sortKey: 'role',
      render: (item) => <Badge variant="tag">{ROLE_LABELS[item.role]}</Badge>,
    },
    {
      key: 'school',
      header: 'Escola',
      sortKey: 'schoolName',
      render: (item) => <span className="text-slate-mid">{item.schoolName ?? 'Sem escola'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <StatusDot
            active={item.status === 'active'}
            activeLabel="Ativo"
            inactiveLabel="Inativo"
          />
          {item.mustChangePassword && <Badge variant="highlight">Senha temporária</Badge>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'whitespace-nowrap text-right',
      render: (item) =>
        // Suporte não redefine a própria senha nem a de outra conta de Suporte por aqui.
        item.role === 'support' || item.id === user?.userId ? null : (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<HiOutlineKey className="h-4 w-4" />}
            onClick={() => setResetting(item)}
          >
            Redefinir senha
          </Button>
        ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Usuários"
          subtitle="Todas as contas de todas as escolas e perfis. Para quem não consegue entrar, redefina a senha."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Nome ou e-mail…"
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={statusFilterOptions(MASCULINE_STATUS_LABELS)}
          extraFilter={
            <div className="sm:w-48">
              <Select
                bare
                aria-label="Filtrar por perfil de acesso"
                options={ROLE_FILTER_OPTIONS}
                value={role}
                onChange={(event) => setRole(event.target.value)}
              />
            </div>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineUsers />}
            title="Não foi possível carregar os usuários"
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
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="usuário(s)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineUsers />}
                title="Nenhum usuário encontrado"
                description="Ajuste a busca ou os filtros."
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

        <PasswordResetDialog
          accountName={resetting?.name ?? null}
          onConfirm={() => resetSupportUserPassword(resetting!.id)}
          onClose={() => setResetting(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
