import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineArrowPath, HiOutlineLink, HiOutlinePlus, HiOutlineXMark } from 'react-icons/hi2'
import { Avatar, Button, ConfirmDialog, EmptyState } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { statusFilterOptions, useStatusFilter } from '@/hooks/useStatusFilter'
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
import { cn } from '@/utils/cn'
import { useClassroomTeacherNames } from '@/hooks/useClassroomTeacherNames'
import { TeacherAssignmentFormModal } from './TeacherAssignmentFormModal'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

interface TeacherRow {
  teacherId: string
  teacherName: string
  assignments: TeacherAssignment[]
}

// Uma linha por professor, com todas as turmas dele (decisão do usuário): o agrupamento é feito aqui,
// sobre a lista inteira de atribuições, que no piloto cabe numa página da API.
export function TeacherAssignmentsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const [modalTeacherId, setModalTeacherId] = useState<string | null>(null)
  const [toEnd, setToEnd] = useState<TeacherAssignment | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, pageSize, setPage])

  const query = useQuery({
    queryKey: ['teacher-assignments', 'grouped', { status }],
    queryFn: () =>
      listTeacherAssignments({
        pageSize: LOOKUP_SIZE,
        status: apiStatus as TeacherAssignmentStatus | undefined,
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
  // Uma turma tem um professor só: as que já têm ficam fora da escolha.
  const teacherNamesByClassroomId = useClassroomTeacherNames()
  const classroomOptions = useMemo(
    () =>
      classrooms
        .filter((item) => item.status === 'active' && !teacherNamesByClassroomId.has(item.id))
        .map((item) => ({ value: item.id, label: item.name })),
    [classrooms, teacherNamesByClassroomId],
  )

  const rows = useMemo<TeacherRow[]>(() => {
    const byTeacher = new Map<string, TeacherAssignment[]>()
    for (const assignment of query.data?.data ?? []) {
      byTeacher.set(assignment.teacherId, [...(byTeacher.get(assignment.teacherId) ?? []), assignment])
    }
    const term = search.toLowerCase()
    return [...byTeacher.entries()]
      .map(([teacherId, assignments]) => ({
        teacherId,
        teacherName: teacherNameById.get(teacherId) ?? 'Professor',
        assignments: [...assignments].sort((a, b) =>
          (classroomNameById.get(a.classroomId) ?? '').localeCompare(
            classroomNameById.get(b.classroomId) ?? '',
            'pt-BR',
          ),
        ),
      }))
      .filter((row) => !term || row.teacherName.toLowerCase().includes(term))
      .sort((a, b) => a.teacherName.localeCompare(b.teacherName, 'pt-BR'))
  }, [query.data, teacherNameById, classroomNameById, search])

  const total = rows.length
  const paginated = rows.slice((page - 1) * pageSize, (page - 1) * pageSize + pageSize)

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

  const prerequisitesLoaded = !teachersQuery.isLoading && !classroomsQuery.isLoading
  const noPrerequisites =
    prerequisitesLoaded &&
    (teacherOptions.length === 0 || !classrooms.some((item) => item.status === 'active'))
  const allClassroomsTaken = prerequisitesLoaded && !noPrerequisites && classroomOptions.length === 0

  const columns: DataTableColumn<TeacherRow>[] = [
    {
      key: 'teacher',
      header: 'Professor',
      render: (row) => (
        <Link
          to={`/team/${row.teacherId}`}
          className="inline-flex items-center gap-3 font-medium text-slate-dark transition-colors hover:text-chalkboard"
        >
          <Avatar name={row.teacherName} size="sm" />
          {row.teacherName}
        </Link>
      ),
    },
    {
      key: 'classrooms',
      header: 'Turmas',
      render: (row) => (
        <ul className="flex flex-wrap gap-2">
          {row.assignments.map((assignment) => {
            const classroomName = classroomNameById.get(assignment.classroomId) ?? 'Turma'
            const isActive = assignment.status === 'active'
            return (
              <li
                key={assignment.id}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-3 text-sm',
                  isActive
                    ? 'border-chalkboard-light bg-chalkboard-bg text-chalkboard'
                    : 'border-chalk-dust bg-chalk text-slate-mid',
                )}
              >
                {classroomName}
                {!isActive && <span className="text-xs">(encerrada)</span>}
                <button
                  type="button"
                  aria-label={
                    isActive
                      ? `Encerrar ${row.teacherName} em ${classroomName}`
                      : `Reativar ${row.teacherName} em ${classroomName}`
                  }
                  disabled={statusMutation.isPending}
                  onClick={() => (isActive ? setToEnd(assignment) : statusMutation.mutate(assignment))}
                  className={cn(
                    'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-chalkboard',
                    isActive
                      ? 'hover:bg-crayon-red-bg hover:text-crayon-red'
                      : 'hover:bg-chalkboard-bg hover:text-chalkboard',
                  )}
                >
                  {isActive ? (
                    <HiOutlineXMark className="h-4 w-4" />
                  ) : (
                    <HiOutlineArrowPath className="h-4 w-4" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<HiOutlinePlus className="h-4 w-4" />}
            onClick={() => setModalTeacherId(row.teacherId)}
            disabled={classroomOptions.length === 0}
          >
            Adicionar turmas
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
          statusOptions={statusFilterOptions({ active: 'Ativas', inactive: 'Encerradas', all: 'Todas' })}
          action={
            <Button
              leftIcon={<HiOutlinePlus className="h-4 w-4" />}
              onClick={() => setModalTeacherId('')}
              disabled={noPrerequisites || allClassroomsTaken}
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

        {allClassroomsTaken && (
          <div className="mb-4 rounded-lg border-soft border-pencil-deep/30 bg-pencil-soft px-4 py-3 text-sm text-pencil-deep">
            Todas as turmas ativas já têm professor. Para trocar o professor de uma turma, encerre a
            atribuição atual no × da turma.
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
            items={paginated}
            getRowKey={(row) => row.teacherId}
            isLoading={query.isLoading}
            itemNoun="professor(es)"
            isFiltered={Boolean(search) || !statusIsDefault}
            emptyState={
              <EmptyState
                icon={<HiOutlineLink />}
                title={
                  search || !statusIsDefault ? 'Nenhuma atribuição encontrada' : 'Nenhuma atribuição'
                }
                description={
                  search || !statusIsDefault
                    ? 'Ajuste a busca ou o filtro de status.'
                    : 'Atribua um professor às turmas dele.'
                }
              />
            }
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}

        <TeacherAssignmentFormModal
          isOpen={modalTeacherId !== null}
          onClose={() => setModalTeacherId(null)}
          onSubmit={handleSubmit}
          teacherOptions={
            modalTeacherId
              ? teacherOptions.filter((option) => option.value === modalTeacherId)
              : teacherOptions
          }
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
              perderá o acesso à turma{' '}
              <strong className="text-slate-dark">
                {toEnd ? (classroomNameById.get(toEnd.classroomId) ?? '') : ''}
              </strong>{' '}
              e aos registros dos alunos dela. Você pode reativar a atribuição depois.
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
