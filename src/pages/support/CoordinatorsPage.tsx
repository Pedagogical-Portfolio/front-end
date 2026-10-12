import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineKey,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineUserGroup,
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
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  createCoordinator,
  listCoordinators,
  toggleCoordinatorStatus,
  updateCoordinator,
  resetCoordinatorPassword,
  type Coordinator,
} from '@/services/coordinatorsService'
import { listSchools } from '@/services/schoolsService'
import { useStatusFilter } from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

export function CoordinatorsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<Coordinator | null>(null)
  const [editing, setEditing] = useState<Coordinator | null>(null)
  const [resetting, setResetting] = useState<Coordinator | null>(null)

  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['coordinators', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listCoordinators({
        page,
        pageSize,
        search: search || undefined,
        status: apiStatus,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const schoolsQuery = useQuery({
    queryKey: ['schools', 'lookup'],
    queryFn: () => listSchools(),
  })
  const schoolNameById = useMemo(
    () => new Map((schoolsQuery.data ?? []).slice(0, LOOKUP_SIZE).map((s) => [s.id, s.name])),
    [schoolsQuery.data],
  )

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  // Sem toast: o CreateAccountModal já mostra o resultado.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const created = await createCoordinator({
      name: values.name,
      email: values.email,
      phone: values.phone,
      schoolId: values.schoolId ?? '',
    })
    queryClient.invalidateQueries({ queryKey: ['coordinators'] })
    return created
  }

  const statusMutation = useMutation({
    mutationFn: (coordinator: Coordinator) =>
      toggleCoordinatorStatus(
        coordinator.id,
        coordinator.status === 'active' ? 'inactive' : 'active',
      ),
    onSuccess: (_data, coordinator) => {
      showToast({
        message: coordinator.status === 'active' ? 'Coordenador inativado.' : 'Coordenador reativado.',
        variant: 'success',
      })
      setToDeactivate(null)
      queryClient.invalidateQueries({ queryKey: ['coordinators'] })
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(search) || !statusIsDefault

  const columns: DataTableColumn<Coordinator>[] = [
    {
      key: 'name',
      header: 'Coordenador',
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
      key: 'school',
      header: 'Escola',
      render: (item) => (
        <span className="text-slate-mid">
          {(item.schoolId && schoolNameById.get(item.schoolId)) ?? '—'}
        </span>
      ),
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
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<HiOutlineKey className="h-4 w-4" />}
            onClick={() => setResetting(item)}
          >
            Redefinir senha
          </Button>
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
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Coordenadores"
          subtitle="Contas de Coordenação de todas as escolas."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar coordenador…"
          statusValue={status}
          onStatusChange={setStatus}
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Novo coordenador
            </Button>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Não foi possível carregar os coordenadores"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="coordenador(es)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineUserGroup />}
                title={isFiltered ? 'Nenhum coordenador encontrado' : 'Nenhum coordenador cadastrado'}
                description={
                  isFiltered
                    ? 'Ajuste a busca.'
                    : 'Crie a primeira conta de Coordenador de uma escola.'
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

        <CreateAccountModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Criar conta de Coordenador"
          showSchoolSelect
          onSubmit={handleCreate}
        />

        <PasswordResetDialog
          accountName={resetting?.name ?? null}
          onConfirm={() => resetCoordinatorPassword(resetting!.id)}
          onClose={() => setResetting(null)}
        />

        <EditAccountModal
          isOpen={editing !== null}
          onClose={() => setEditing(null)}
          title="Editar coordenador"
          account={editing}
          onSubmit={async (values) => {
            if (!editing) return
            try {
              await updateCoordinator(editing.id, values)
              showToast({ message: 'Dados do coordenador atualizados.', variant: 'success' })
              queryClient.invalidateQueries({ queryKey: ['coordinators'] })
            } catch (error) {
              // E-mail repetido já aparece embaixo do campo; o aviso fica para os outros erros.
              if (!(error instanceof ApiError && error.status === 409)) {
                notifyError(error, 'Não foi possível salvar as alterações.')
              }
              throw error
            }
          }}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar coordenador"
          description={
            <>
              <strong className="text-slate-dark">{toDeactivate?.name}</strong> perde acesso
              ao sistema até ser reativado.
            </>
          }
          confirmLabel="Inativar"
          isLoading={statusMutation.isPending}
          onConfirm={() => toDeactivate && statusMutation.mutate(toDeactivate)}
          onClose={() => setToDeactivate(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
