import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineArchiveBox, HiOutlineArrowPath, HiOutlineLink, HiOutlinePlus } from 'react-icons/hi2'
import { Avatar, Button, ConfirmDialog, EmptyState, StatusDot } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  listTeacherAssignments,
  createTeacherAssignments,
  toggleTeacherAssignmentStatus,
  type CreateTeacherAssignmentsInput,
  type TeacherAssignment,
  type TeacherAssignmentStatus,
} from '@/services/teacherAssignmentsService'
import { listTeachers } from '@/services/teachersService'
import { listClassrooms } from '@/services/classroomsService'
import { TeacherAssignmentFormModal } from './TeacherAssignmentFormModal'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

export function TeacherAssignmentsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const [status, setStatus] = useUrlState('status')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toEnd, setToEnd] = useState<TeacherAssignment | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['teacher-assignments', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listTeacherAssignments({
        page,
        pageSize,
        search: search || undefined,
        status: (status || undefined) as TeacherAssignmentStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'all'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })

  const teachersData = teachersQuery.data?.data
  const classroomsData = classroomsQuery.data?.data
  const teachers = useMemo(() => teachersData ?? [], [teachersData])
  const classrooms = useMemo(() => classroomsData ?? [], [classroomsData])

  const teacherNameById = useMemo(
    () => new Map(teachers.map((item) => [item.id, item.name])),
    [teachers],
  )
  const classroomNameById = useMemo(
    () => new Map(classrooms.map((item) => [item.id, item.name])),
    [classrooms],
  )
  const teacherOptions = useMemo(
    () =>
      teachers
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [teachers],
  )
  const classroomOptions = useMemo(
    () =>
      classrooms
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [classrooms],
  )

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['teacher-assignments'] })
  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const statusMutation = useMutation({
    mutationFn: (item: TeacherAssignment) =>
      toggleTeacherAssignmentStatus(item.id, item.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'active' ? 'Atribuição encerrada.' : 'Atribuição reativada.',
        variant: 'success',
      })
      setToEnd(null)
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar a atribuição.'),
  })

  const handleSubmit = async (values: CreateTeacherAssignmentsInput) => {
    try {
      await createTeacherAssignments(values)
      showToast({
        message:
          values.classroomIds.length > 1
            ? `Professor atribuído a ${values.classroomIds.length} turmas.`
            : 'Professor atribuído.',
        variant: 'success',
      })
      invalidate()
    } catch (error) {
      notifyError(error, 'Não foi possível atribuir.')
      throw error
    }
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const noPrerequisites =
    !teachersQuery.isLoading &&
    !classroomsQuery.isLoading &&
    (teacherOptions.length === 0 || classroomOptions.length === 0)

  const columns: DataTableColumn<TeacherAssignment>[] = [
    {
      key: 'teacher',
      header: 'Professor',
      render: (item) => (
        <span className="inline-flex items-center gap-3">
          <Avatar name={teacherNameById.get(item.teacherId) ?? '?'} size="sm" />
          <span className="font-medium text-slate-dark">
            {teacherNameById.get(item.teacherId) ?? 'Professor'}
          </span>
        </span>
      ),
    },
    {
      key: 'classroom',
      header: 'Turma',
      render: (item) => (
        <span className="text-slate-mid">{classroomNameById.get(item.classroomId) ?? 'Turma'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <StatusDot
          active={item.status === 'active'}
          activeLabel="Ativa"
          inactiveLabel="Encerrada"
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end">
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
              item.status === 'active' ? setToEnd(item) : statusMutation.mutate(item)
            }
          >
            {item.status === 'active' ? 'Encerrar' : 'Reativar'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Professores por turma"
          subtitle="Qual professor dá aula em cada turma. É o que libera a turma para ele no sistema."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar professor…"
          statusValue={status}
          onStatusChange={setStatus}
          action={
            <Button
              leftIcon={<HiOutlinePlus className="h-4 w-4" />}
              onClick={() => setModalOpen(true)}
              disabled={noPrerequisites}
            >
              Nova atribuição
            </Button>
          }
        />

        {noPrerequisites && (
          <div className="mb-4 rounded-lg border-soft border-pencil-deep/30 bg-pencil-soft px-4 py-3 text-sm text-pencil-deep">
            É preciso ter professores e turmas ativos para atribuir.
          </div>
        )}

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineLink />}
            title="Não foi possível carregar as atribuições"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="atribuição(ões)"
            isFiltered={Boolean(search || status)}
            emptyState={
              <EmptyState
                icon={<HiOutlineLink />}
                title={status ? 'Nenhuma atribuição encontrada' : 'Nenhuma atribuição'}
                description={
                  status ? 'Ajuste o filtro de status.' : 'Atribua um professor a uma turma.'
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

        <TeacherAssignmentFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          teacherOptions={teacherOptions}
          classroomOptions={classroomOptions}
        />

        <ConfirmDialog
          isOpen={toEnd !== null}
          title="Encerrar atribuição"
          description={
            <>
              <strong className="text-slate-dark">
                {toEnd ? (teacherNameById.get(toEnd.teacherId) ?? 'O professor') : ''}
              </strong>{' '}
              perderá o acesso a esta turma e aos registros dos alunos dela. Você pode reativar
              a atribuição depois.
            </>
          }
          confirmLabel="Encerrar"
          isLoading={statusMutation.isPending}
          onConfirm={() => toEnd && statusMutation.mutate(toEnd)}
          onClose={() => setToEnd(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
