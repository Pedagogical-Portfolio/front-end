import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineClipboardDocumentList,
  HiOutlinePlus,
  HiOutlineArrowDownTray,
} from 'react-icons/hi2'
import { Avatar, Button, ConfirmDialog, EmptyState, Select, StatusDot } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  listEnrollments,
  createEnrollment,
  toggleEnrollmentStatus,
  type CreateEnrollmentInput,
  type Enrollment,
  type EnrollmentStatus,
} from '@/services/enrollmentsService'
import { listStudents } from '@/services/studentsService'
import { listClassrooms } from '@/services/classroomsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { formatDate } from '@/utils/format'
import { EnrollmentFormModal } from './EnrollmentFormModal'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

export function EnrollmentsPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [status, setStatus] = useUrlState('status')
  const [academicYearFilter, setAcademicYearFilter] = useUrlState('academicYear')
  const [classroomFilter, setClassroomFilter] = useUrlState('classroom')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toEnd, setToEnd] = useState<Enrollment | null>(null)

  useEffect(() => {
    setPage(1)
  }, [status, classroomFilter, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['enrollments', { page, pageSize, status, classroomFilter, sort }],
    queryFn: () =>
      listEnrollments({
        page,
        pageSize,
        status: (status || undefined) as EnrollmentStatus | undefined,
        classroomId: classroomFilter || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const studentsQuery = useQuery({
    queryKey: ['students', 'lookup'],
    queryFn: () => listStudents({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'lookup'],
    queryFn: () => listAcademicYears({ pageSize: LOOKUP_SIZE }),
  })

  const studentsData = studentsQuery.data?.data
  const classroomsData = classroomsQuery.data?.data
  const students = useMemo(() => studentsData ?? [], [studentsData])
  const classrooms = useMemo(() => classroomsData ?? [], [classroomsData])
  const academicYears = useMemo(
    () => academicYearsQuery.data?.data ?? [],
    [academicYearsQuery.data],
  )

  const studentNameById = useMemo(
    () => new Map(students.map((item) => [item.id, item.name])),
    [students],
  )
  const classroomNameById = useMemo(
    () => new Map(classrooms.map((item) => [item.id, item.name])),
    [classrooms],
  )
  const studentOptions = useMemo(
    () =>
      students
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [students],
  )
  const classroomOptions = useMemo(
    () =>
      classrooms
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [classrooms],
  )

  // Filtro por turma (Matrículas) — o ciclo letivo só existe pra estreitar
  // as opções de turma no select (não é enviado ao backend por si só: o
  // vínculo real que a listagem entende é `classroomId`, não `academicYearId`
  // diretamente nesta tabela).
  const academicYearFilterOptions = useMemo(
    () => [
      { value: '', label: 'Todos os ciclos' },
      ...academicYears.map((item) => ({ value: item.id, label: String(item.year) })),
    ],
    [academicYears],
  )
  const classroomFilterOptions = useMemo(
    () => [
      { value: '', label: 'Todas as turmas' },
      ...classrooms
        .filter((item) => !academicYearFilter || item.academicYearId === academicYearFilter)
        .map((item) => ({ value: item.id, label: item.name })),
    ],
    [classrooms, academicYearFilter],
  )

  // Trocar o ciclo pode deixar a turma selecionada fora da nova lista de
  // opções — sem isso, o filtro continuaria aplicado a uma turma que nem
  // aparece mais no select.
  useEffect(() => {
    if (!classroomFilter) return
    if (!classroomFilterOptions.some((option) => option.value === classroomFilter)) {
      setClassroomFilter('')
    }
  }, [classroomFilterOptions, classroomFilter, setClassroomFilter])

  // Atalho "Nova matrícula" da Início: chega aqui com `?novo=1` e o modal
  // já abre sozinho, sem precisar de um segundo clique em "Nova matrícula"
  // — só depois que aluno/turma ativos carregarem, senão abriria um
  // formulário sem opção nenhuma pra escolher.
  useEffect(() => {
    if (searchParams.get('novo') !== '1') return
    if (studentsQuery.isLoading || classroomsQuery.isLoading) return
    if (studentOptions.length > 0 && classroomOptions.length > 0) {
      setModalOpen(true)
    }
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('novo')
      return next
    })
  }, [
    searchParams,
    setSearchParams,
    studentsQuery.isLoading,
    classroomsQuery.isLoading,
    studentOptions,
    classroomOptions,
  ])

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['enrollments'] })
  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const createMutation = useMutation({
    mutationFn: (values: CreateEnrollmentInput) => createEnrollment(values),
    onSuccess: () => {
      showToast({ message: 'Aluno matriculado.', variant: 'success' })
      invalidate()
    },
  })

  const statusMutation = useMutation({
    mutationFn: (item: Enrollment) =>
      toggleEnrollmentStatus(item.id, item.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'active' ? 'Matrícula encerrada.' : 'Matrícula reativada.',
        variant: 'success',
      })
      setToEnd(null)
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar a matrícula.'),
  })

  const handleSubmit = async (values: CreateEnrollmentInput) => {
    try {
      await createMutation.mutateAsync(values)
    } catch (error) {
      notifyError(error, 'Não foi possível matricular.')
      throw error
    }
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(status || classroomFilter)
  const noPrerequisites =
    !studentsQuery.isLoading &&
    !classroomsQuery.isLoading &&
    (studentOptions.length === 0 || classroomOptions.length === 0)

  const columns: DataTableColumn<Enrollment>[] = [
    {
      key: 'student',
      header: 'Aluno',
      render: (item) => (
        <span className="inline-flex items-center gap-3">
          <Avatar name={studentNameById.get(item.studentId) ?? '?'} size="sm" />
          <span className="font-medium text-slate-dark">
            {studentNameById.get(item.studentId) ?? 'Aluno'}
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
      key: 'startDate',
      header: 'Início',
      sortKey: 'startDate',
      render: (item) => <span className="text-slate-mid">{formatDate(item.startDate)}</span>,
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
          title="Matrículas"
          subtitle="Vínculo de alunos às turmas por período."
          statusValue={status}
          onStatusChange={setStatus}
          action={
            <div className="flex gap-2">
              <Button
                leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
                onClick={() =>
                  navigate(`/enrollments/imprimir${status ? `?status=${status}` : ''}`)
                }
              >
                Download
              </Button>
              <Button
                leftIcon={<HiOutlinePlus className="h-4 w-4" />}
                onClick={() => setModalOpen(true)}
                disabled={noPrerequisites}
              >
                Nova matrícula
              </Button>
            </div>
          }
        />

        <div className="mb-4 flex flex-wrap gap-3">
          <div className="sm:w-48">
            <Select
              bare
              aria-label="Filtrar por ciclo letivo"
              options={academicYearFilterOptions}
              value={academicYearFilter}
              onChange={(event) => setAcademicYearFilter(event.target.value)}
            />
          </div>
          <div className="sm:w-56">
            <Select
              bare
              aria-label="Filtrar por turma"
              options={classroomFilterOptions}
              value={classroomFilter}
              onChange={(event) => setClassroomFilter(event.target.value)}
            />
          </div>
        </div>

        {noPrerequisites && (
          <div className="mb-4 rounded-lg border-soft border-pencil-deep/30 bg-pencil-soft px-4 py-3 text-sm text-pencil-deep">
            É preciso ter alunos e turmas ativos para matricular.
          </div>
        )}

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentList />}
            title="Não foi possível carregar as matrículas"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="matrícula(s)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineClipboardDocumentList />}
                title={isFiltered ? 'Nenhuma matrícula encontrada' : 'Nenhuma matrícula'}
                description={
                  isFiltered
                    ? 'Ajuste os filtros de status, ciclo ou turma.'
                    : 'Matricule o primeiro aluno em uma turma.'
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

        <EnrollmentFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          studentOptions={studentOptions}
          classroomOptions={classroomOptions}
        />

        <ConfirmDialog
          isOpen={toEnd !== null}
          title="Encerrar matrícula"
          description={
            <>
              A matrícula de{' '}
              <strong className="text-slate-dark">
                {toEnd ? (studentNameById.get(toEnd.studentId) ?? 'este aluno') : ''}
              </strong>{' '}
              nesta turma será encerrada. O aluno deixará de aparecer para o professor da turma.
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
