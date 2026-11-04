import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineKey,
  HiOutlineLink,
  HiOutlinePlus,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormError,
  Input,
  PencilLoader,
  Select,
  StatusDot,
  PasswordResetDialog,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageHeader, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useSchoolStaff } from '@/hooks/useSchoolStaff'
import { ApiError } from '@/services/apiClient'
import { formatPhoneInput, PHONE_FORMAT_REGEX } from '@/utils/formatPhone'
import {
  STAFF_ROLE_LABEL,
  STAFF_ROLE_OPTIONS,
  toggleStaffStatus,
  updateStaff,
  updateStaffRole,
  resetStaffPassword,
  type StaffRole,
} from '@/services/staffService'
import {
  listTeacherAssignments,
  createTeacherAssignments,
  toggleTeacherAssignmentStatus,
  type TeacherAssignment,
} from '@/services/teacherAssignmentsService'
import { listClassrooms } from '@/services/classroomsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { TeacherAssignmentFormModal } from './TeacherAssignmentFormModal'
import { StaffRoleAccessList } from './StaffRoleAccess'
import { ALL_STATUSES, statusFilterOptions } from '@/hooks/useStatusFilter'

const LOOKUP_SIZE = 100

const accountSchema = z.object({
  name: z.string().min(1, 'Informe o nome'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  phone: z
    .string()
    .min(1, 'Informe o telefone')
    .refine((value) => PHONE_FORMAT_REGEX.test(value), 'Telefone incompleto'),
})

type AccountValues = z.infer<typeof accountSchema>

// Mesma estrutura para todo perfil: dados da conta, perfil de acesso e o quadro próprio do perfil.
export function UserDetailPage() {
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [toDeactivate, setToDeactivate] = useState(false)
  const [resettingPassword, setResettingPassword] = useState(false)
  const [selectedRole, setSelectedRole] = useState<StaffRole>('teacher')
  const [roleBlockError, setRoleBlockError] = useState<string | null>(null)

  const { members, isLoading, isError, error, refetch } = useSchoolStaff()
  const user = useMemo(() => members.find((member) => member.id === userId), [members, userId])

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: '', email: '', phone: '' },
  })

  useEffect(() => {
    if (!user) return
    reset({ name: user.name, email: user.email, phone: user.phone ?? '' })
    setSelectedRole(user.role)
    setRoleBlockError(null)
  }, [user, reset])

  const invalidateLists = () => {
    queryClient.invalidateQueries({ queryKey: ['teachers'] })
    queryClient.invalidateQueries({ queryKey: ['pedagogues'] })
    queryClient.invalidateQueries({ queryKey: ['principals'] })
  }

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const submitAccount = handleSubmit(async (values) => {
    if (!user) return
    try {
      await updateStaff(user.id, values)
      showToast({ message: 'Dados da conta atualizados.', variant: 'success' })
      invalidateLists()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: error.message })
      } else {
        notifyError(error, 'Não foi possível salvar as alterações.')
      }
    }
  })

  const roleMutation = useMutation({
    mutationFn: (role: StaffRole) => updateStaffRole(userId, role),
    onSuccess: (_data, role) => {
      showToast({ message: `Perfil trocado para ${STAFF_ROLE_LABEL[role]}.`, variant: 'success' })
      invalidateLists()
    },
    onError: (error) => {
      if (error instanceof ApiError) setRoleBlockError(error.message)
      else notifyError(error, 'Não foi possível trocar o perfil de acesso.')
    },
  })

  const statusMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Conta não carregada')
      return toggleStaffStatus(user)
    },
    onSuccess: () => {
      showToast({
        message: user?.status === 'active' ? 'Conta inativada.' : 'Conta reativada.',
        variant: 'success',
      })
      setToDeactivate(false)
      invalidateLists()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  if (isLoading) {
    return (
      <PageContainer width="wide">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando conta" />
        </div>
      </PageContainer>
    )
  }

  // Sem a lista não dá para saber se a conta existe: não dizer "não encontrada" por engano.
  if (!user && isError) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Não foi possível carregar a conta"
          description={error instanceof ApiError ? error.message : undefined}
          action={
            <Button size="sm" onClick={refetch}>
              Tentar de novo
            </Button>
          }
        />
      </PageContainer>
    )
  }

  if (!user) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Conta não encontrada"
          action={
            <Button size="sm" onClick={() => navigate('/team')}>
              Voltar para a equipe
            </Button>
          }
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="wide">
        <Breadcrumb items={[{ label: 'Equipe', to: '/team' }, { label: user.name }]} />

        <PageHeader
          leading={<Avatar name={user.name} size="lg" />}
          title={user.name}
          subtitle={
            <span className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant="tag">{STAFF_ROLE_LABEL[user.role]}</Badge>
              <StatusDot
                active={user.status === 'active'}
                activeLabel="Ativo"
                inactiveLabel="Inativo"
              />
            </span>
          }
          actions={
            <>
              <Button
                variant="secondary"
                leftIcon={<HiOutlineKey className="h-4 w-4" />}
                onClick={() => setResettingPassword(true)}
              >
                Redefinir senha
              </Button>
              <Button
                variant={user.status === 'active' ? 'danger' : 'primary'}
                leftIcon={
                  user.status === 'active' ? (
                    <HiOutlineArchiveBox className="h-4 w-4" />
                  ) : (
                    <HiOutlineArrowPath className="h-4 w-4" />
                  )
                }
                isLoading={statusMutation.isPending}
                onClick={() =>
                  user.status === 'active' ? setToDeactivate(true) : statusMutation.mutate()
                }
              >
                {user.status === 'active' ? 'Inativar' : 'Reativar'}
              </Button>
            </>
          }
        />

        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-medium text-slate-dark">Dados da conta</h2>
            <form onSubmit={submitAccount} noValidate className="flex flex-col gap-1">
              <Input label="Nome" error={errors.name?.message} {...register('name')} />
              <Input
                label="E-mail"
                type="email"
                helperText="É o e-mail que a pessoa usa para entrar no sistema."
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label="Telefone"
                type="tel"
                error={errors.phone?.message}
                {...register('phone', {
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                    event.target.value = formatPhoneInput(event.target.value)
                  },
                })}
              />
              <div className="mt-3 flex justify-end">
                <Button type="submit" isLoading={isSubmitting}>
                  Salvar dados
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-medium text-slate-dark">Perfil de acesso</h2>
            <div className="flex flex-col gap-1">
              <Select
                label="Perfil"
                options={STAFF_ROLE_OPTIONS.map(({ value, label }) => ({ value, label }))}
                value={selectedRole}
                onChange={(event) => {
                  setSelectedRole(event.target.value as StaffRole)
                  setRoleBlockError(null)
                }}
              />
              <StaffRoleAccessList role={selectedRole} />
              <FormError message={roleBlockError} />
              <div className="mt-3 flex justify-end">
                <Button
                  variant="secondary"
                  disabled={selectedRole === user.role}
                  isLoading={roleMutation.isPending}
                  onClick={() => roleMutation.mutate(selectedRole)}
                >
                  Trocar perfil
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {user.role === 'teacher' ? (
          <ClassroomsTab teacherId={user.id} teacherName={user.name} />
        ) : (
          <Card>
            <h2 className="mb-1 text-base font-medium text-slate-dark">Turmas</h2>
            <p className="text-sm text-slate-mid">
              O {STAFF_ROLE_LABEL[user.role]} não recebe turmas: só o perfil Professor tem turmas
              atribuídas. O que ele acessa está em Perfil de acesso, acima.
            </p>
          </Card>
        )}

        <PasswordResetDialog
          accountName={resettingPassword ? user.name : null}
          onConfirm={() => resetStaffPassword(user.id)}
          onClose={() => setResettingPassword(false)}
        />

        <ConfirmDialog
          isOpen={toDeactivate}
          title="Inativar conta"
          description={
            <>
              <strong className="text-slate-dark">{user.name}</strong> perde acesso ao sistema
              até ser reativado.
            </>
          }
          confirmLabel="Inativar"
          isLoading={statusMutation.isPending}
          onConfirm={() => statusMutation.mutate()}
          onClose={() => setToDeactivate(false)}
        />
      </PageContainer>
    </PageTransition>
  )
}

// Filtra por teacherId no cliente: a API não tem esse filtro.
function ClassroomsTab({ teacherId, teacherName }: { teacherId: string; teacherName: string }) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [searchInput, setSearchInput] = useState('')
  const [status, setStatus] = useState('active')
  const [modalOpen, setModalOpen] = useState(false)
  const [toEnd, setToEnd] = useState<TeacherAssignment | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status])

  const assignmentsQuery = useQuery({
    queryKey: ['teacher-assignments', 'lookup'],
    queryFn: () => listTeacherAssignments({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'lookup'],
    queryFn: () => listAcademicYears({ pageSize: LOOKUP_SIZE }),
  })

  const classroomsData = classroomsQuery.data?.data
  const classrooms = useMemo(() => classroomsData ?? [], [classroomsData])
  const classroomById = useMemo(
    () => new Map(classrooms.map((item) => [item.id, item])),
    [classrooms],
  )
  const academicYearById = useMemo(
    () => new Map((academicYearsQuery.data?.data ?? []).map((item) => [item.id, item])),
    [academicYearsQuery.data],
  )
  // Uma turma tem um professor só: as que já têm (deste ou de outro professor) ficam fora da escolha.
  const occupiedClassroomIds = useMemo(
    () =>
      new Set(
        (assignmentsQuery.data?.data ?? [])
          .filter((item) => item.status === 'active')
          .map((item) => item.classroomId),
      ),
    [assignmentsQuery.data],
  )
  const classroomOptions = useMemo(
    () =>
      classrooms
        .filter((item) => item.status === 'active' && !occupiedClassroomIds.has(item.id))
        .map((item) => ({ value: item.id, label: item.name })),
    [classrooms, occupiedClassroomIds],
  )

  const allAssignments = useMemo(
    () => (assignmentsQuery.data?.data ?? []).filter((item) => item.teacherId === teacherId),
    [assignmentsQuery.data, teacherId],
  )
  const filtered = useMemo(() => {
    const term = search.toLowerCase()
    return allAssignments.filter((item) => {
      const classroomName = classroomById.get(item.classroomId)?.name ?? ''
      if (term && !classroomName.toLowerCase().includes(term)) return false
      if (status !== ALL_STATUSES && item.status !== status) return false
      return true
    })
  }, [allAssignments, classroomById, search, status])
  const total = filtered.length
  const paginated = filtered.slice((page - 1) * pageSize, (page - 1) * pageSize + pageSize)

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

  const handleSubmit = async (values: { teacherId: string; classroomIds: string[] }) => {
    try {
      await createTeacherAssignments(values)
      showToast({
        message:
          values.classroomIds.length > 1
            ? `${values.classroomIds.length} turmas atribuídas.`
            : 'Turma atribuída.',
        variant: 'success',
      })
      invalidate()
    } catch (error) {
      notifyError(error, 'Não foi possível atribuir a turma.')
      throw error
    }
  }

  const columns: DataTableColumn<TeacherAssignment>[] = [
    {
      key: 'classroom',
      header: 'Turma',
      render: (item) => (
        <span className="font-medium text-slate-dark">
          {classroomById.get(item.classroomId)?.name ?? 'Turma'}
        </span>
      ),
    },
    {
      key: 'cycle',
      header: 'Ano letivo',
      render: (item) => {
        const classroom = classroomById.get(item.classroomId)
        const academicYear = classroom ? academicYearById.get(classroom.academicYearId) : undefined
        return <span className="text-slate-mid">{academicYear ? academicYear.year : '—'}</span>
      },
    },
    {
      key: 'status',
      header: 'Status',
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

  const isLoading = assignmentsQuery.isLoading || classroomsQuery.isLoading

  return (
    <div>
      <ListToolbar
        isSection
          title="Turmas do professor"
        subtitle={`Turmas em que ${teacherName} faz a chamada, a avaliação e o conteúdo diário.`}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar turma…"
        statusValue={status}
        onStatusChange={setStatus}
        statusOptions={statusFilterOptions({ active: 'Ativas', inactive: 'Encerradas', all: 'Todas' })}
        action={
          <Button
            leftIcon={<HiOutlinePlus className="h-4 w-4" />}
            onClick={() => setModalOpen(true)}
            disabled={classroomOptions.length === 0}
          >
            Atribuir turma
          </Button>
        }
      />

      <DataTable
        columns={columns}
        items={paginated}
        getRowKey={(item) => item.id}
        isLoading={isLoading}
        itemNoun="turma(s)"
        isFiltered={Boolean(search) || status !== 'active'}
        emptyState={
          <EmptyState
            icon={<HiOutlineLink />}
            title={search || status !== 'active' ? 'Nenhuma turma encontrada' : 'Nenhuma turma atribuída'}
            description={
              search || status !== 'active' ? 'Ajuste a busca ou o filtro.' : 'Atribua uma turma a este professor.'
            }
          />
        }
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />

      <TeacherAssignmentFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        teacherOptions={[{ value: teacherId, label: teacherName }]}
        classroomOptions={classroomOptions}
      />

      <ConfirmDialog
        isOpen={toEnd !== null}
        title="Encerrar atribuição"
        description={
          <>
            <strong className="text-slate-dark">{teacherName}</strong> perderá o acesso a esta
            turma e aos registros dos alunos dela. Você pode reativar a atribuição depois.
          </>
        }
        confirmLabel="Encerrar"
        isLoading={statusMutation.isPending}
        onConfirm={() => toEnd && statusMutation.mutate(toEnd)}
        onClose={() => setToEnd(null)}
      />
    </div>
  )
}
