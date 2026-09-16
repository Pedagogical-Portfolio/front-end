import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineArchiveBox, HiOutlineArrowPath, HiOutlinePlus } from 'react-icons/hi2'
import {
  Avatar,
  Button,
  ConfirmDialog,
  CreateAccountModal,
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
import {
  createTeacher,
  listTeachers,
  toggleTeacherStatus,
  type Teacher,
} from '@/services/teachersService'
import { listTeacherAssignments } from '@/services/teacherAssignmentsService'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

// Professor nasce direto pelo Coordenador (mesmo fluxo de senha temporária
// + troca obrigatória de Coordenador) — o antigo convite por token
// (StaffInviteModal, POST /invites) foi removido.
export function TeamPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<Teacher | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, sort.key, sort.direction, pageSize, setPage])

  const teachersQuery = useQuery({
    queryKey: ['teachers', { page, pageSize, search, sort }],
    queryFn: () =>
      listTeachers({
        page,
        pageSize,
        search: search || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })
  // Nº de turmas atribuídas por professor — ajuda a identificar quem está
  // sobrecarregado ou sem nenhuma turma, sem cruzar manualmente com
  // Atribuições. Mesmo padrão de lookup (pageSize 100) já usado em Turmas.
  const teacherAssignmentsQuery = useQuery({
    queryKey: ['teacher-assignments', 'lookup', 'active'],
    queryFn: () => listTeacherAssignments({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })

  const teachers = teachersQuery.data?.data ?? []
  const total = teachersQuery.data?.meta.total ?? 0
  const classroomCountByTeacherId = useMemo(() => {
    const map = new Map<string, number>()
    for (const assignment of teacherAssignmentsQuery.data?.data ?? []) {
      map.set(assignment.teacherId, (map.get(assignment.teacherId) ?? 0) + 1)
    }
    return map
  }, [teacherAssignmentsQuery.data])

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  // Sem showToast aqui de propósito: o próprio CreateAccountModal já mostra
  // o resultado (painel com a senha temporária no sucesso, erro inline na
  // falha) — duplicar via modal de feedback empilharia um modal sobre o
  // outro.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const created = await createTeacher({
      name: values.name,
      email: values.email,
      phone: values.phone,
    })
    queryClient.invalidateQueries({ queryKey: ['teachers'] })
    return created
  }

  const statusMutation = useMutation({
    mutationFn: (teacher: Teacher) =>
      toggleTeacherStatus(teacher.id, teacher.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, teacher) => {
      showToast({
        message: teacher.status === 'active' ? 'Professor inativado.' : 'Professor reativado.',
        variant: 'success',
      })
      setToDeactivate(null)
      queryClient.invalidateQueries({ queryKey: ['teachers'] })
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const columns: DataTableColumn<Teacher>[] = [
    {
      key: 'name',
      header: 'Professor',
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
      key: 'classroomCount',
      header: 'Turmas',
      render: (item) => (
        <span className="text-slate-mid">{classroomCountByTeacherId.get(item.id) ?? 0}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <StatusDot
          active={item.status === 'active'}
          activeLabel="Ativo"
          inactiveLabel="Inativo"
        />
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

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Equipe"
          subtitle="Professores da escola."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar professor…"
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Novo professor
            </Button>
          }
        />

        <DataTable
          columns={columns}
          items={teachers}
          getRowKey={(item) => item.id}
          isLoading={teachersQuery.isLoading}
          itemNoun="professor(es)"
          isFiltered={Boolean(search)}
          emptyState={
            <div className="text-center text-sm text-slate-mid">
              {search ? 'Nenhum professor encontrado.' : 'Nenhum professor ativo. Crie a primeira conta.'}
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
          title="Criar conta de Professor"
          onSubmit={handleCreate}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar professor"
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
