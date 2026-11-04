import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineInformationCircle,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ConfirmDialog,
  CreateAccountModal,
  Select,
  StatusDot,
  type CreateAccountResult,
  type CreateAccountValues,
} from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import { createTeacher } from '@/services/teachersService'
import { createPedagogue } from '@/services/pedagoguesService'
import { createPrincipal } from '@/services/principalsService'
import {
  STAFF_ROLE_LABEL,
  STAFF_ROLE_OPTIONS,
  toggleStaffStatus,
  type StaffMember,
} from '@/services/staffService'
import { useSchoolStaff } from '@/hooks/useSchoolStaff'
import { SelectedRoleAccess, StaffRoleAccessModal } from './StaffRoleAccess'
import { useStatusFilter } from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20
const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Todos os perfis' },
  ...STAFF_ROLE_OPTIONS.map(({ value, label }) => ({ value, label })),
]

export function UsersPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const [role, setRole] = useUrlState('role')
  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const { sort, toggleSort } = useTableSort('name')
  const [modalOpen, setModalOpen] = useState(false)
  const [accessInfoOpen, setAccessInfoOpen] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<StaffMember | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, role, status, sort.key, sort.direction, pageSize, setPage])

  const { members: allUsers, isLoading, isError, error, refetch } = useSchoolStaff()

  const filtered = useMemo(() => {
    const term = search.toLowerCase()
    return allUsers.filter((user) => {
      if (term && !user.name.toLowerCase().includes(term)) return false
      if (role && user.role !== role) return false
      if (apiStatus && user.status !== apiStatus) return false
      return true
    })
  }, [allUsers, search, role, apiStatus])

  const sorted = useMemo(() => {
    const direction = sort.direction === 'desc' ? -1 : 1
    const valueOf = (user: StaffMember) => {
      if (sort.key === 'role') return STAFF_ROLE_LABEL[user.role]
      if (sort.key === 'status') return user.status
      return user.name
    }
    return [...filtered].sort((a, b) => valueOf(a).localeCompare(valueOf(b), 'pt-BR') * direction)
  }, [filtered, sort])

  const total = sorted.length
  const paginated = sorted.slice((page - 1) * pageSize, (page - 1) * pageSize + pageSize)

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const invalidateLists = () => {
    queryClient.invalidateQueries({ queryKey: ['teachers'] })
    queryClient.invalidateQueries({ queryKey: ['pedagogues'] })
    queryClient.invalidateQueries({ queryKey: ['principals'] })
  }

  // Sem toast: o CreateAccountModal já mostra o resultado.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const input = { name: values.name, email: values.email, phone: values.phone }
    const created =
      values.role === 'pedagogue'
        ? await createPedagogue(input)
        : values.role === 'principal'
          ? await createPrincipal(input)
          : await createTeacher(input)
    invalidateLists()
    return created
  }

  const statusMutation = useMutation({
    mutationFn: (user: StaffMember) => toggleStaffStatus(user),
    onSuccess: (_data, user) => {
      showToast({
        message: user.status === 'active' ? 'Conta inativada.' : 'Conta reativada.',
        variant: 'success',
      })
      setToDeactivate(null)
      invalidateLists()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const columns: DataTableColumn<StaffMember>[] = [
    {
      key: 'name',
      header: 'Nome',
      sortKey: 'name',
      render: (item) => (
        <button
          type="button"
          onClick={() => navigate(`/team/${item.id}`)}
          className="inline-flex cursor-pointer items-center gap-3 text-left transition-colors hover:text-chalkboard"
        >
          <Avatar name={item.name} size="sm" />
          <span className="font-medium text-slate-dark">{item.name}</span>
        </button>
      ),
    },
    {
      key: 'role',
      header: 'Perfil de acesso',
      sortKey: 'role',
      render: (item) => <Badge variant="tag">{STAFF_ROLE_LABEL[item.role]}</Badge>,
    },
    {
      key: 'contact',
      header: 'Contato',
      render: (item) => (
        <div className="flex flex-col text-sm">
          <span className="text-slate-dark">{item.email}</span>
          {item.phone && <span className="text-slate-mid">{item.phone}</span>}
        </div>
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
            onClick={() => navigate(`/team/${item.id}`)}
          >
            Editar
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

  const isFiltered = Boolean(search || role) || !statusIsDefault

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Equipe"
          subtitle="Crie aqui as contas de Professor, Pedagogo e Diretor. Cada perfil vê partes diferentes do sistema."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar pelo nome…"
          statusValue={status}
          onStatusChange={setStatus}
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
          action={
            <>
              <Button
                variant="secondary"
                leftIcon={<HiOutlineInformationCircle className="h-4 w-4" />}
                onClick={() => setAccessInfoOpen(true)}
              >
                O que cada perfil acessa
              </Button>
              <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
                Nova conta
              </Button>
            </>
          }
        />

        {isError ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Não foi possível carregar a equipe"
            description={error instanceof ApiError ? error.message : undefined}
            action={
              <Button size="sm" onClick={refetch}>
                Tentar de novo
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={columns}
            items={paginated}
            getRowKey={(item) => item.id}
            isLoading={isLoading}
            itemNoun="conta(s)"
            isFiltered={isFiltered}
            emptyState={
              <div className="text-center text-sm text-slate-mid">
                {isFiltered
                  ? 'Nenhuma conta encontrada.'
                  : 'Nenhuma conta ainda. Use "Nova conta" para criar a primeira.'}
              </div>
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

        <StaffRoleAccessModal isOpen={accessInfoOpen} onClose={() => setAccessInfoOpen(false)} />

        <CreateAccountModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Nova conta da equipe"
          showRoleSelect
          roleOptions={STAFF_ROLE_OPTIONS.map(({ value, label }) => ({ value, label }))}
          renderRoleDetails={(role) => <SelectedRoleAccess role={role} />}
          onSubmit={handleCreate}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar conta"
          description={
            <>
              <strong className="text-slate-dark">{toDeactivate?.name}</strong> perde acesso ao
              sistema até ser reativado.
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
