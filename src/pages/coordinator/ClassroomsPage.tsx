import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineRectangleStack,
} from 'react-icons/hi2'
import { Button, ConfirmDialog, EmptyState, StatusDot } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  listClassrooms,
  createClassroom,
  updateClassroom,
  toggleClassroomStatus,
  type Classroom,
  type ClassroomStatus,
  type CreateClassroomInput,
} from '@/services/classroomsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { listTeacherAssignments } from '@/services/teacherAssignmentsService'
import { listTeachers } from '@/services/teachersService'
import { listEnrollments } from '@/services/enrollmentsService'
import { formatDate } from '@/utils/format'
import { ClassroomFormModal } from './ClassroomFormModal'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

const STATUS_OPTIONS = [
  { value: '', label: 'Todos os status' },
  { value: 'active', label: 'Ativas' },
  { value: 'inactive', label: 'Inativas' },
]

export function ClassroomsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const [status, setStatus] = useUrlState('status')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Classroom | null>(null)
  const [toDeactivate, setToDeactivate] = useState<Classroom | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['classrooms', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listClassrooms({
        page,
        pageSize,
        search: search || undefined,
        status: (status || undefined) as ClassroomStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'all'],
    queryFn: () => listAcademicYears({ pageSize: 100 }),
  })

  const academicYearsData = academicYearsQuery.data?.data
  const academicYears = useMemo(() => academicYearsData ?? [], [academicYearsData])
  const yearById = useMemo(
    () => new Map(academicYears.map((item) => [item.id, item.year])),
    [academicYears],
  )
  const options = useMemo(
    () => academicYears.map((item) => ({ value: item.id, label: String(item.year) })),
    [academicYears],
  )

  // "Professor responsável" e "Nº de alunos" direto na lista — sem isso, é
  // preciso ir até Atribuições ou Matrículas pra saber se uma turma tem
  // professor ou quantos alunos ela tem. Mesmo padrão de lookup (pageSize
  // 100, aceitável na escala do piloto) já usado em outras telas.
  const teacherAssignmentsQuery = useQuery({
    queryKey: ['teacher-assignments', 'lookup', 'active'],
    queryFn: () => listTeacherAssignments({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
  })
  const enrollmentsQuery = useQuery({
    queryKey: ['enrollments', 'lookup', 'active'],
    queryFn: () => listEnrollments({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })

  const teacherNameById = useMemo(
    () => new Map((teachersQuery.data?.data ?? []).map((item) => [item.id, item.name])),
    [teachersQuery.data],
  )
  const teacherNamesByClassroomId = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const assignment of teacherAssignmentsQuery.data?.data ?? []) {
      const name = teacherNameById.get(assignment.teacherId)
      if (!name) continue
      const current = map.get(assignment.classroomId) ?? []
      current.push(name)
      map.set(assignment.classroomId, current)
    }
    return map
  }, [teacherAssignmentsQuery.data, teacherNameById])
  const studentCountByClassroomId = useMemo(() => {
    const map = new Map<string, number>()
    for (const enrollment of enrollmentsQuery.data?.data ?? []) {
      map.set(enrollment.classroomId, (map.get(enrollment.classroomId) ?? 0) + 1)
    }
    return map
  }, [enrollmentsQuery.data])

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['classrooms'] })
  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const saveMutation = useMutation({
    mutationFn: (values: CreateClassroomInput) =>
      editing ? updateClassroom(editing.id, values) : createClassroom(values),
    onSuccess: () => {
      showToast({ message: editing ? 'Turma atualizada.' : 'Turma criada.', variant: 'success' })
      invalidate()
    },
  })

  const statusMutation = useMutation({
    mutationFn: (item: Classroom) =>
      toggleClassroomStatus(item.id, item.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'active' ? 'Turma inativada.' : 'Turma reativada.',
        variant: 'success',
      })
      setToDeactivate(null)
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const handleSubmit = async (values: CreateClassroomInput) => {
    try {
      await saveMutation.mutateAsync(values)
    } catch (error) {
      notifyError(error, 'Não foi possível salvar a turma.')
      throw error
    }
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const noAcademicYears = !academicYearsQuery.isLoading && options.length === 0
  const isFiltered = Boolean(search || status)

  const columns: DataTableColumn<Classroom>[] = [
    {
      key: 'name',
      header: 'Turma',
      sortKey: 'name',
      // Leva ao mesmo espaço de trabalho do Professor (Frequência,
      // Conteúdo diário, Avaliação BNCC), em modo leitura — segundo
      // caminho de entrada do Coordenador (seção 7 da especificação).
      render: (item) => (
        <Link
          to={`/turmas/${item.id}`}
          className="font-medium text-chalkboard underline-offset-2 hover:underline"
        >
          {item.name}
        </Link>
      ),
    },
    {
      key: 'year',
      header: 'Ciclo',
      render: (item) => yearById.get(item.academicYearId) ?? '—',
    },
    {
      key: 'teacher',
      header: 'Professor responsável',
      render: (item) => (
        <span className="text-slate-mid">
          {(teacherNamesByClassroomId.get(item.id) ?? []).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'studentCount',
      header: 'Nº de alunos',
      render: (item) => (
        <span className="text-slate-mid">{studentCountByClassroomId.get(item.id) ?? 0}</span>
      ),
    },
    {
      key: 'dailyLog',
      header: 'Relatório Diário',
      render: (item) => (
        <StatusDot
          active={item.dailyLogEnabled}
          activeLabel="Ativo"
          inactiveLabel="Inativo"
          className="text-slate-mid"
        />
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
          inactiveLabel="Inativa"
        />
      ),
    },
    {
      key: 'createdAt',
      header: 'Criada em',
      render: (item) => <span className="text-slate-mid">{formatDate(item.createdAt)}</span>,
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
            onClick={() => {
              setEditing(item)
              setModalOpen(true)
            }}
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

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Turmas"
          subtitle="Turmas por ciclo letivo."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar turma…"
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={STATUS_OPTIONS}
          action={
            <Button
              leftIcon={<HiOutlinePlus className="h-4 w-4" />}
              onClick={openCreate}
              disabled={noAcademicYears}
            >
              Nova turma
            </Button>
          }
        />

        {noAcademicYears && (
          <div className="mb-4 rounded-lg border-soft border-pencil-deep/30 bg-pencil-soft px-4 py-3 text-sm text-pencil-deep">
            Nenhum ciclo letivo cadastrado. Crie um ciclo antes de adicionar turmas.
          </div>
        )}

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineRectangleStack />}
            title="Não foi possível carregar as turmas"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="turma(s)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineRectangleStack />}
                title={isFiltered ? 'Nenhuma turma encontrada' : 'Nenhuma turma cadastrada'}
                description={
                  isFiltered
                    ? 'Ajuste a busca ou o filtro de status.'
                    : 'Cadastre a primeira turma da escola.'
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

        <ClassroomFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          classroom={editing}
          academicYearOptions={options}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar turma"
          description={
            <>
              A turma <strong className="text-slate-dark">{toDeactivate?.name}</strong> deixará
              de aparecer nas listas ativas e não poderá receber novas matrículas. Você pode
              reativá-la depois.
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
