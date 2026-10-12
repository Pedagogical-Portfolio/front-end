import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineKey,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineShieldCheck,
} from 'react-icons/hi2'
import {
  Avatar,
  Button,
  ConfirmDialog,
  CreateAccountModal,
  EditAccountModal,
  EmptyState,
  StatusDot,
  type CreateAccountResult,
  type CreateAccountValues,
  PasswordResetDialog,
} from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/hooks/useAuth'
import {
  createSupportAccount,
  listSupportAccounts,
  toggleSupportAccountStatus,
  resetSupportAccountPassword,
  updateSupportAccount,
  type SupportAccount,
} from '@/services/supportService'
import {
  FEMININE_STATUS_LABELS,
  statusFilterOptions,
  useStatusFilter,
} from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20

export function SupportAccountsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SupportAccount | null>(null)
  const [resetting, setResetting] = useState<SupportAccount | null>(null)
  const { showToast } = useToast()
  const { user } = useAuth()
  const [toDeactivate, setToDeactivate] = useState<SupportAccount | null>(null)

  const statusMutation = useMutation({
    mutationFn: (account: SupportAccount) =>
      toggleSupportAccountStatus(account.id, account.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, account) => {
      showToast({
        message: account.status === 'active' ? 'Conta inativada.' : 'Conta reativada.',
        variant: 'success',
      })
      setToDeactivate(null)
      queryClient.invalidateQueries({ queryKey: ['support-accounts'] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível alterar a conta.',
        variant: 'error',
      }),
  })

  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['support-accounts', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listSupportAccounts({
        page,
        pageSize,
        search: search || undefined,
        status: apiStatus,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  // Sem toast: o CreateAccountModal já mostra o resultado.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const created = await createSupportAccount({
      name: values.name,
      email: values.email,
      phone: values.phone,
    })
    queryClient.invalidateQueries({ queryKey: ['support-accounts'] })
    return created
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(search) || !statusIsDefault

  const columns: DataTableColumn<SupportAccount>[] = [
    {
      key: 'name',
      header: 'Suporte',
      sortKey: 'name',
      render: (item) => (
        <span className="inline-flex items-center gap-3">
          <Avatar name={item.name} size="sm" />
          <span className="font-medium text-slate-dark">{item.name}</span>
        </span>
      ),
    },
    {
      key: 'email',
      header: 'E-mail',
      render: (item) => <span className="text-slate-mid">{item.email}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <StatusDot active={item.status === 'active'} activeLabel="Ativo" inactiveLabel="Inativo" />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
            onClick={() => setEditing(item)}
          >
            Editar
          </Button>
          {/* A própria conta não se inativa nem se redefine: para a própria senha existe "Alterar senha". */}
          {item.id !== user?.userId && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HiOutlineKey className="h-4 w-4" />}
              onClick={() => setResetting(item)}
            >
              Redefinir senha
            </Button>
          )}
          {item.id !== user?.userId && (
            <Button
              variant={item.status === 'active' ? 'danger' : 'primary'}
              size="sm"
              leftIcon={
                item.status === 'active' ? (
                  <HiOutlineArchiveBox className="h-4 w-4" />
                ) : (
                  <HiOutlineArrowPath className="h-4 w-4" />
                )
              }
              isLoading={statusMutation.isPending && statusMutation.variables?.id === item.id}
              onClick={() =>
                item.status === 'active' ? setToDeactivate(item) : statusMutation.mutate(item)
              }
            >
              {item.status === 'active' ? 'Inativar' : 'Reativar'}
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Contas de Suporte"
          subtitle="Contas da equipe técnica: veem todas as escolas, a auditoria e os erros do sistema."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar conta de Suporte…"
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={statusFilterOptions(FEMININE_STATUS_LABELS)}
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Nova conta de Suporte
            </Button>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineShieldCheck />}
            title="Não foi possível carregar as contas de Suporte"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="conta(s) de Suporte"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineShieldCheck />}
                title={isFiltered ? 'Nenhuma conta encontrada' : 'Nenhuma conta de Suporte cadastrada'}
                description={isFiltered ? 'Ajuste a busca ou o filtro de status.' : 'Crie a primeira conta de Suporte adicional.'}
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

        <CreateAccountModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Criar conta de Suporte"
          onSubmit={handleCreate}
        />

        <PasswordResetDialog
          accountName={resetting?.name ?? null}
          onConfirm={() => resetSupportAccountPassword(resetting!.id)}
          onClose={() => setResetting(null)}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar conta de Suporte"
          description={
            <>
              <strong className="text-slate-dark">{toDeactivate?.name}</strong> perde o acesso a
              todas as escolas até ser reativado.
            </>
          }
          confirmLabel="Inativar"
          isLoading={statusMutation.isPending}
          onConfirm={() => toDeactivate && statusMutation.mutate(toDeactivate)}
          onClose={() => setToDeactivate(null)}
        />

        <EditAccountModal
          isOpen={editing !== null}
          onClose={() => setEditing(null)}
          title="Editar conta de Suporte"
          account={editing}
          onSubmit={async (values) => {
            if (!editing) return
            try {
              await updateSupportAccount(editing.id, values)
              showToast({ message: 'Dados da conta atualizados.', variant: 'success' })
              queryClient.invalidateQueries({ queryKey: ['support-accounts'] })
            } catch (error) {
              if (!(error instanceof ApiError && error.status === 409)) {
                showToast({
                  message: error instanceof ApiError ? error.message : 'Não foi possível salvar.',
                  variant: 'error',
                })
              }
              throw error
            }
          }}
        />
      </PageContainer>
    </PageTransition>
  )
}
