import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlinePencilSquare,
  HiOutlineArrowUpTray,
  HiOutlinePlus,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DownloadPdfButton,
  EmptyState,
  StatusDot,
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
  listStudents,
  createStudent,
  updateStudent,
  toggleStudentStatus,
  type Student,
  type StudentStatus,
} from '@/services/studentsService'
import { listEnrollments } from '@/services/enrollmentsService'
import { listClassrooms } from '@/services/classroomsService'
import { formatDateOfBirth } from '@/utils/format'
import { StudentImportModal } from './StudentImportModal'
import { StudentFormModal, type StudentFormSubmitValues } from './StudentFormModal'
import { useStatusFilter } from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

export function StudentsPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  // Padrão por nome (ordem alfabética), não "mais recente primeiro" como as outras listas.
  const { sort, toggleSort } = useTableSort('name')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Student | null>(null)
  const [toDeactivate, setToDeactivate] = useState<Student | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['students', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listStudents({
        page,
        pageSize,
        search: search || undefined,
        status: apiStatus as StudentStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const enrollmentsQuery = useQuery({
    queryKey: ['enrollments', 'lookup', 'active'],
    queryFn: () => listEnrollments({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const activeClassroomOptions = useMemo(
    () =>
      (classroomsQuery.data?.data ?? [])
        .filter((classroom) => classroom.status === 'active')
        .map((classroom) => ({ value: classroom.id, label: classroom.name })),
    [classroomsQuery.data],
  )
  const classroomNameById = useMemo(
    () => new Map((classroomsQuery.data?.data ?? []).map((item) => [item.id, item.name])),
    [classroomsQuery.data],
  )
  const currentClassroomIdByStudentId = useMemo(
    () =>
      new Map((enrollmentsQuery.data?.data ?? []).map((item) => [item.studentId, item.classroomId])),
    [enrollmentsQuery.data],
  )
  const currentClassroomNameByStudentId = useMemo(
    () =>
      new Map(
        (enrollmentsQuery.data?.data ?? []).map((item) => [
          item.studentId,
          classroomNameById.get(item.classroomId) ?? 'Turma',
        ]),
      ),
    [enrollmentsQuery.data, classroomNameById],
  )

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['students'] })
  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const saveMutation = useMutation({
    mutationFn: (values: StudentFormSubmitValues) =>
      editing
        ? updateStudent(editing.id, values)
        : createStudent({ ...values, classroomId: values.classroomId ?? undefined }),
    onSuccess: () => {
      showToast({
        message: editing ? 'Aluno atualizado.' : 'Aluno cadastrado.',
        variant: 'success',
      })
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['enrollments'] })
    },
  })

  const statusMutation = useMutation({
    mutationFn: (student: Student) =>
      toggleStudentStatus(student.id, student.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, student) => {
      showToast({
        message: student.status === 'active' ? 'Aluno inativado.' : 'Aluno reativado.',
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

  // Atalho "Novo aluno" da Início chega com ?novo=1 e já abre o formulário.
  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    if (searchParams.get('novo') !== '1') return
    setEditing(null)
    setModalOpen(true)
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('novo')
        return next
      },
      { replace: true },
    )
  }, [searchParams, setSearchParams])

  const handleSubmit = async (values: StudentFormSubmitValues) => {
    try {
      await saveMutation.mutateAsync(values)
    } catch (error) {
      // Matrícula repetida aparece embaixo do campo, no próprio formulário.
      if (!(error instanceof ApiError && error.status === 409)) {
        notifyError(error, 'Não foi possível salvar o aluno.')
      }
      throw error
    }
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(search) || !statusIsDefault

  const columns: DataTableColumn<Student>[] = [
    {
      key: 'name',
      header: 'Aluno',
      sortKey: 'name',
      render: (item) => (
        <button
          type="button"
          onClick={() => navigate(`/alunos/${item.id}`)}
          className="inline-flex cursor-pointer items-center gap-3 text-left transition-colors hover:text-chalkboard"
        >
          <Avatar name={item.name} size="sm" />
          <span className="font-medium text-slate-dark">{item.name}</span>
        </button>
      ),
    },
    {
      key: 'classroom',
      header: 'Turma atual',
      render: (item) => (
        <span className="text-slate-mid">
          {currentClassroomNameByStudentId.get(item.id) ?? '—'}
        </span>
      ),
    },
    {
      key: 'dateOfBirth',
      header: 'Nascimento',
      sortKey: 'dateOfBirth',
      render: (item) => <span className="text-slate-mid">{formatDateOfBirth(item.dateOfBirth)}</span>,
    },
    {
      key: 'imageConsent',
      header: 'Consent. imagem',
      render: (item) => (
        <Badge variant={item.imageConsentGiven ? 'success' : 'highlight'}>
          {item.imageConsentGiven ? 'Autorizado' : 'Pendente'}
        </Badge>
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
          title="Alunos"
          subtitle="Gerencie os alunos da escola."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar aluno…"
          statusValue={status}
          onStatusChange={setStatus}
          action={
            <>
              {/* Os filtros seguem na URL para a folha reproduzir o recorte da tela. */}
              <DownloadPdfButton
                onClick={() =>
                  navigate(
                    `/students/imprimir?${new URLSearchParams({
                      ...(search ? { search } : {}),
                      ...(apiStatus ? { status: apiStatus } : {}),
                    })}`,
                  )
                }
              />
              <Button
                leftIcon={<HiOutlineArrowUpTray className="h-4 w-4" />}
                onClick={() => setImportOpen(true)}
              >
                Importar alunos
              </Button>
              <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={openCreate}>
                Novo aluno
              </Button>
            </>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Não foi possível carregar os alunos"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="aluno(s)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineUserGroup />}
                title={isFiltered ? 'Nenhum aluno encontrado' : 'Nenhum aluno cadastrado'}
                description={
                  isFiltered
                    ? 'Ajuste a busca ou o filtro de status.'
                    : 'Cadastre o primeiro aluno para começar.'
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

        <StudentFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          student={editing}
          classroomOptions={activeClassroomOptions}
          currentClassroomId={editing ? currentClassroomIdByStudentId.get(editing.id) : null}
        />

        <StudentImportModal
          isOpen={importOpen}
          onClose={() => setImportOpen(false)}
          onImported={invalidate}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar aluno"
          description={
            <>
              <strong className="text-slate-dark">{toDeactivate?.name}</strong> sai da turma
              (a matrícula é encerrada hoje e fica no histórico) e deixa de aparecer para o
              professor. Para voltar, reative e escolha a turma em Editar.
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
