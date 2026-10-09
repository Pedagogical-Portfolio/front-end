import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineLink,
  HiOutlinePlus,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormError,
  Input,
  PencilLoader,
  Select,
  StatusDot,
  Tabs,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { ApiError } from '@/services/apiClient'
import { formatPhoneInput, PHONE_FORMAT_REGEX } from '@/utils/formatPhone'
import { listTeachers, toggleTeacherStatus, type Teacher } from '@/services/teachersService'
import { listPedagogues, togglePedagogueStatus, type Pedagogue } from '@/services/pedagoguesService'
import { updateStaff, updateStaffRole, type StaffRole } from '@/services/staffService'
import {
  listTeacherAssignments,
  createTeacherAssignment,
  toggleTeacherAssignmentStatus,
  type TeacherAssignment,
} from '@/services/teacherAssignmentsService'
import { listClassrooms } from '@/services/classroomsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { TeacherAssignmentFormModal } from './TeacherAssignmentFormModal'

const LOOKUP_SIZE = 100

type StaffRow = (Teacher | Pedagogue) & { role: StaffRole }

const ROLE_LABEL: Record<StaffRole, string> = {
  teacher: 'Professor',
  pedagogue: 'Pedagogo',
}

const ROLE_OPTIONS = [
  { value: 'teacher', label: 'Professor' },
  { value: 'pedagogue', label: 'Pedagogo' },
]

const basicInfoSchema = z.object({
  name: z.string().min(1, 'Informe o nome'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  phone: z
    .string()
    .min(1, 'Informe o telefone')
    .refine((value) => PHONE_FORMAT_REGEX.test(value), 'Telefone incompleto'),
  role: z.enum(['teacher', 'pedagogue']),
})

type BasicInfoValues = z.infer<typeof basicInfoSchema>

// Edição de Professor/Pedagogo — substitui o "ver turmas" que vivia em
// Equipe (modal) e reaproveita a MESMA lógica de Atribuições numa aba
// escopada a esta pessoa, em vez de recriá-la (seção "Turmas" abaixo).
export function UserDetailPage() {
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'basic' | 'classrooms'>('basic')
  const [toDeactivate, setToDeactivate] = useState(false)
  const [roleBlockError, setRoleBlockError] = useState<string | null>(null)

  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
  })
  const pedagoguesQuery = useQuery({
    queryKey: ['pedagogues', 'lookup'],
    queryFn: () => listPedagogues({ pageSize: LOOKUP_SIZE }),
  })

  const user = useMemo<StaffRow | undefined>(() => {
    const teacher = teachersQuery.data?.data.find((item) => item.id === userId)
    if (teacher) return { ...teacher, role: 'teacher' as const }
    const pedagogue = pedagoguesQuery.data?.data.find((item) => item.id === userId)
    if (pedagogue) return { ...pedagogue, role: 'pedagogue' as const }
    return undefined
  }, [teachersQuery.data, pedagoguesQuery.data, userId])

  const isLoading = teachersQuery.isLoading || pedagoguesQuery.isLoading

  // Se a pessoa deixou de ser Professor (troca de perfil salva), a aba
  // "Turmas" some — sem isso, dava pra ficar numa aba que não existe mais
  // pro perfil atual.
  useEffect(() => {
    if (user && user.role !== 'teacher' && activeTab === 'classrooms') {
      setActiveTab('basic')
    }
  }, [user, activeTab])

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BasicInfoValues>({
    resolver: zodResolver(basicInfoSchema),
    defaultValues: { name: '', email: '', phone: '', role: 'teacher' },
  })

  useEffect(() => {
    if (!user) return
    reset({ name: user.name, email: user.email, phone: user.phone ?? '', role: user.role })
  }, [user, reset])

  const invalidateLists = () => {
    queryClient.invalidateQueries({ queryKey: ['teachers'] })
    queryClient.invalidateQueries({ queryKey: ['pedagogues'] })
  }

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const submitBasicInfo = handleSubmit(async (values) => {
    if (!user) return
    setRoleBlockError(null)
    try {
      if (values.role !== user.role) {
        try {
          await updateStaffRole(user.id, values.role)
        } catch (error) {
          // Bloqueio de troca de perfil com atribuições ativas (§4 do
          // pedido): mensagem inline, sem salvar mais nada — nem os outros
          // campos deste mesmo formulário.
          if (error instanceof ApiError) {
            setRoleBlockError(error.message)
          } else {
            notifyError(error, 'Não foi possível trocar o perfil de acesso.')
          }
          return
        }
      }
      await updateStaff(user.id, { name: values.name, email: values.email, phone: values.phone })
      showToast({ message: 'Dados atualizados.', variant: 'success' })
      invalidateLists()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: error.message })
      } else {
        notifyError(error, 'Não foi possível salvar as alterações.')
      }
    }
  })

  const statusMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Usuário não carregado')
      const nextStatus = user.status === 'active' ? 'inactive' : 'active'
      return user.role === 'teacher'
        ? toggleTeacherStatus(user.id, nextStatus)
        : togglePedagogueStatus(user.id, nextStatus)
    },
    onSuccess: () => {
      showToast({
        message: user?.status === 'active' ? 'Usuário inativado.' : 'Usuário reativado.',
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
          <PencilLoader label="Carregando usuário" />
        </div>
      </PageContainer>
    )
  }

  if (!user) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Usuário não encontrado"
          action={
            <Button size="sm" onClick={() => navigate('/team')}>
              Voltar
            </Button>
          }
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="wide">
        <Breadcrumb items={[{ label: 'Usuários', to: '/team' }, { label: user.name }]} />

        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size="lg" />
            <div>
              <h1 className="text-title font-medium text-slate-dark">{user.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-mid">
                <span>{ROLE_LABEL[user.role]}</span>
                <StatusDot
                  active={user.status === 'active'}
                  activeLabel="Ativo"
                  inactiveLabel="Inativo"
                />
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate('/team')}>
              Voltar
            </Button>
            <Button
              variant={user.status === 'active' ? 'danger' : 'primary'}
              size="sm"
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
          </div>
        </header>

        <div className="mb-5">
          <Tabs
            tabs={[
              { key: 'basic', label: 'Dados básicos' },
              ...(user.role === 'teacher' ? [{ key: 'classrooms', label: 'Turmas' }] : []),
            ]}
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as 'basic' | 'classrooms')}
          />
        </div>

        {activeTab === 'basic' && (
          <Card className="max-w-xl">
            <form onSubmit={submitBasicInfo} noValidate className="flex flex-col gap-1">
              <Select
                label="Perfil de acesso"
                options={ROLE_OPTIONS}
                error={errors.role?.message}
                {...register('role', {
                  onChange: () => setRoleBlockError(null),
                })}
              />
              <FormError message={roleBlockError} />
              <Input label="Nome" error={errors.name?.message} {...register('name')} />
              <Input
                label="E-mail"
                type="email"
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
                  Salvar alterações
                </Button>
              </div>
            </form>
          </Card>
        )}

        {activeTab === 'classrooms' && user.role === 'teacher' && (
          <ClassroomsTab teacherId={user.id} teacherName={user.name} />
        )}

        <ConfirmDialog
          isOpen={toDeactivate}
          title="Inativar usuário"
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

// Mesma tela "Atribuições" (TeacherAssignmentsPage), só escopada a um
// professor — reaproveita o serviço/modal existentes, filtrando
// client-side por teacherId (a API não tem esse filtro, e não vale a pena
// criar um só por causa desta aba, mesma decisão de UsersPage).
function ClassroomsTab({ teacherId, teacherName }: { teacherId: string; teacherName: string }) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [searchInput, setSearchInput] = useState('')
  const [status, setStatus] = useState('')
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
  const classroomOptions = useMemo(
    () =>
      classrooms
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [classrooms],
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
      if (status && item.status !== status) return false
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

  const handleSubmit = async (values: { teacherId: string; classroomId: string }) => {
    try {
      await createTeacherAssignment(values)
      showToast({ message: 'Turma atribuída.', variant: 'success' })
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
      header: 'Ciclo',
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
        title="Turmas"
        subtitle={`Turmas atribuídas a ${teacherName}.`}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar turma…"
        statusValue={status}
        onStatusChange={setStatus}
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
        isFiltered={Boolean(search || status)}
        emptyState={
          <EmptyState
            icon={<HiOutlineLink />}
            title={search || status ? 'Nenhuma turma encontrada' : 'Nenhuma turma atribuída'}
            description={
              search || status ? 'Ajuste a busca ou o filtro.' : 'Atribua uma turma a este professor.'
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
