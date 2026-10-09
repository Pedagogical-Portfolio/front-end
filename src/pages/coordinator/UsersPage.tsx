import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineArchiveBox, HiOutlineArrowPath, HiOutlinePlus } from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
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
import { createTeacher, listTeachers, toggleTeacherStatus, type Teacher } from '@/services/teachersService'
import {
  createPedagogue,
  listPedagogues,
  togglePedagogueStatus,
  type Pedagogue,
} from '@/services/pedagoguesService'
import type { StaffRole } from '@/services/staffService'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

type StaffRow = (Teacher | Pedagogue) & { role: StaffRole }

const ROLE_LABEL: Record<StaffRole, string> = {
  teacher: 'Professor',
  pedagogue: 'Pedagogo',
}

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Todos os perfis' },
  { value: 'teacher', label: 'Professor' },
  { value: 'pedagogue', label: 'Pedagogo' },
]

const CREATE_ROLE_OPTIONS = [
  { value: 'teacher', label: 'Professor' },
  { value: 'pedagogue', label: 'Pedagogo' },
]

// Tela unificada de gestão de contas — substitui Equipe (Professor) e
// Pedagogos, que viviam em telas isoladas. Junta as duas listas client-side
// (mesmo padrão de merge em escala de piloto já usado em
// ClassroomStudentsPage/AttendancePage) porque criar um endpoint de listagem
// cross-role só pra isso seria mais risco no backend do que o piloto pede.
export function UsersPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const [role, setRole] = useUrlState('role')
  const [status, setStatus] = useUrlState('status')
  const { sort, toggleSort } = useTableSort('name')
  const [modalOpen, setModalOpen] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<StaffRow | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, role, status, sort.key, sort.direction, pageSize, setPage])

  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
  })
  const pedagoguesQuery = useQuery({
    queryKey: ['pedagogues', 'lookup'],
    queryFn: () => listPedagogues({ pageSize: LOOKUP_SIZE }),
  })

  const isLoading = teachersQuery.isLoading || pedagoguesQuery.isLoading

  const allUsers = useMemo<StaffRow[]>(() => {
    const teachers = (teachersQuery.data?.data ?? []).map((teacher) => ({
      ...teacher,
      role: 'teacher' as const,
    }))
    const pedagogues = (pedagoguesQuery.data?.data ?? []).map((pedagogue) => ({
      ...pedagogue,
      role: 'pedagogue' as const,
    }))
    return [...teachers, ...pedagogues]
  }, [teachersQuery.data, pedagoguesQuery.data])

  const filtered = useMemo(() => {
    const term = search.toLowerCase()
    return allUsers.filter((user) => {
      if (term && !user.name.toLowerCase().includes(term)) return false
      if (role && user.role !== role) return false
      if (status && user.status !== status) return false
      return true
    })
  }, [allUsers, search, role, status])

  const sorted = useMemo(() => {
    const direction = sort.direction === 'desc' ? -1 : 1
    const valueOf = (user: StaffRow) => {
      if (sort.key === 'role') return ROLE_LABEL[user.role]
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
  }

  // Sem showToast aqui de propósito: o próprio CreateAccountModal já mostra
  // o resultado (painel com a senha temporária no sucesso, erro inline na
  // falha) — mesmo motivo de TeamPage/PedagoguesPage.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const input = { name: values.name, email: values.email, phone: values.phone }
    const created =
      values.role === 'pedagogue' ? await createPedagogue(input) : await createTeacher(input)
    invalidateLists()
    return created
  }

  const statusMutation = useMutation({
    mutationFn: (user: StaffRow) => {
      const nextStatus = user.status === 'active' ? 'inactive' : 'active'
      return user.role === 'teacher'
        ? toggleTeacherStatus(user.id, nextStatus)
        : togglePedagogueStatus(user.id, nextStatus)
    },
    onSuccess: (_data, user) => {
      showToast({
        message: user.status === 'active' ? 'Usuário inativado.' : 'Usuário reativado.',
        variant: 'success',
      })
      setToDeactivate(null)
      invalidateLists()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const columns: DataTableColumn<StaffRow>[] = [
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
      render: (item) => <Badge variant="tag">{ROLE_LABEL[item.role]}</Badge>,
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

  const isFiltered = Boolean(search || role || status)

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Usuários"
          subtitle="Contas de Professor e Pedagogo da escola."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar usuário…"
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
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Novo usuário
            </Button>
          }
        />

        <DataTable
          columns={columns}
          items={paginated}
          getRowKey={(item) => item.id}
          isLoading={isLoading}
          itemNoun="usuário(s)"
          isFiltered={isFiltered}
          emptyState={
            <div className="text-center text-sm text-slate-mid">
              {isFiltered
                ? 'Nenhum usuário encontrado.'
                : 'Nenhum usuário ativo. Crie a primeira conta.'}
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

        <CreateAccountModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Criar novo usuário"
          showRoleSelect
          roleOptions={CREATE_ROLE_OPTIONS}
          onSubmit={handleCreate}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar usuário"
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
