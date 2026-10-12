import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineClipboardDocumentCheck,
  HiOutlineDocumentText,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineUserGroup,
  HiOutlineXCircle,
} from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PencilLoader,
  StatusDot,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  fetchStudent,
  updateStudent,
  type UpdateStudentInput,
} from '@/services/studentsService'
import {
  listEnrollments,
  createEnrollment,
  toggleEnrollmentStatus,
  type CreateEnrollmentInput,
  type Enrollment,
} from '@/services/enrollmentsService'
import { listGuardianLinks } from '@/services/guardianLinksService'
import { GUARDIAN_FEATURE_ENABLED, RECORDS_FEATURE_ENABLED } from '@/utils/featureFlags'
import { cn } from '@/utils/cn'
import { listClassrooms } from '@/services/classroomsService'
import { formatDate, formatDateOfBirth } from '@/utils/format'
import { StudentFormModal } from './StudentFormModal'
import { EnrollmentFormModal } from './EnrollmentFormModal'

const LOOKUP_SIZE = 100

export function StudentDetailPage() {
  const { studentId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [enrollmentModalOpen, setEnrollmentModalOpen] = useState(false)
  const [toEndEnrollment, setToEndEnrollment] = useState<Enrollment | null>(null)

  const studentQuery = useQuery({
    queryKey: ['students', studentId],
    queryFn: () => fetchStudent(studentId),
    enabled: Boolean(studentId),
  })

  const enrollmentsQuery = useQuery({
    queryKey: ['enrollments', { studentId }],
    queryFn: () => listEnrollments({ studentId, pageSize: LOOKUP_SIZE }),
    enabled: Boolean(studentId),
  })

  const guardianLinksQuery = useQuery({
    queryKey: ['guardian-links', { studentId }],
    queryFn: () => listGuardianLinks({ studentId, pageSize: LOOKUP_SIZE }),
    enabled: GUARDIAN_FEATURE_ENABLED && Boolean(studentId),
  })

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsData = classroomsQuery.data?.data
  const classroomNameById = useMemo(
    () => new Map((classroomsData ?? []).map((item) => [item.id, item.name])),
    [classroomsData],
  )
  const classroomOptions = useMemo(
    () =>
      (classroomsData ?? [])
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [classroomsData],
  )

  const updateMutation = useMutation({
    mutationFn: (input: UpdateStudentInput) => updateStudent(studentId, input),
    onSuccess: () => {
      showToast({ message: 'Aluno atualizado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students', studentId] })
      queryClient.invalidateQueries({ queryKey: ['enrollments'] })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) return
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar.',
        variant: 'error',
      })
    },
  })

  const invalidateEnrollments = () =>
    queryClient.invalidateQueries({ queryKey: ['enrollments', { studentId }] })
  const notifyEnrollmentError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const createEnrollmentMutation = useMutation({
    mutationFn: (values: CreateEnrollmentInput) => createEnrollment(values),
    onSuccess: () => {
      showToast({ message: 'Aluno matriculado.', variant: 'success' })
      invalidateEnrollments()
    },
  })

  const enrollmentStatusMutation = useMutation({
    mutationFn: (item: Enrollment) =>
      toggleEnrollmentStatus(item.id, item.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'active' ? 'Matrícula encerrada.' : 'Matrícula reativada.',
        variant: 'success',
      })
      setToEndEnrollment(null)
      invalidateEnrollments()
    },
    onError: (error) => notifyEnrollmentError(error, 'Não foi possível alterar a matrícula.'),
  })

  const handleEnrollmentSubmit = async (values: CreateEnrollmentInput) => {
    try {
      await createEnrollmentMutation.mutateAsync(values)
    } catch (error) {
      notifyEnrollmentError(error, 'Não foi possível matricular.')
      throw error
    }
  }

  const student = studentQuery.data
  const enrollments = enrollmentsQuery.data?.data ?? []
  const currentClassroomId =
    enrollments.find((enrollment) => enrollment.status === 'active')?.classroomId ?? null
  const guardianLinks = guardianLinksQuery.data?.data ?? []

  if (studentQuery.isLoading) {
    return (
      <PageContainer width="wide">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando aluno" />
        </div>
      </PageContainer>
    )
  }

  if (studentQuery.isError || !student) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Aluno não encontrado"
          action={<Button size="sm" onClick={() => navigate('/students')}>Voltar</Button>}
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="wide">
        <Breadcrumb items={[{ label: 'Alunos', to: '/students' }, { label: student.name }]} />

        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={student.name} size="lg" />
            <div>
              <h1 className="text-title font-medium text-slate-dark">{student.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-mid">
                <span>{formatDateOfBirth(student.dateOfBirth)}</span>
                {student.registrationNumber && (
                  <span>Matrícula {student.registrationNumber}</span>
                )}
                <StatusDot
                  active={student.status === 'active'}
                  activeLabel="Ativo"
                  inactiveLabel="Inativo"
                />
                <Badge variant={student.imageConsentGiven ? 'success' : 'highlight'}>
                  {student.imageConsentGiven ? (
                    <>
                      <HiOutlineCheckCircle className="mr-1 h-3.5 w-3.5" />
                      Consentimento de imagem
                    </>
                  ) : (
                    <>
                      <HiOutlineXCircle className="mr-1 h-3.5 w-3.5" />
                      Sem consentimento de imagem
                    </>
                  )}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {RECORDS_FEATURE_ENABLED && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<HiOutlineDocumentText className="h-4 w-4" />}
                onClick={() => navigate(`/relatorio/${student.id}`)}
              >
                Portfólio pedagógico
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HiOutlineClipboardDocumentCheck className="h-4 w-4" />}
              onClick={() => navigate(`/avaliacao/${student.id}/relatorio`)}
            >
              Relatório oficial (BNCC)
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
              onClick={() => setEditing(true)}
            >
              Editar
            </Button>
          </div>
        </header>

        <div className={cn('grid gap-4', GUARDIAN_FEATURE_ENABLED && 'lg:grid-cols-2')}>
          <Card>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium text-slate-dark">Histórico de matrículas</h2>
                <p className="text-xs text-slate-mid">Para trocar de turma, use Editar.</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<HiOutlinePlus className="h-4 w-4" />}
                onClick={() => setEnrollmentModalOpen(true)}
                disabled={classroomOptions.length === 0 || currentClassroomId !== null}
              >
                Matricular
              </Button>
            </div>
            {enrollmentsQuery.isLoading ? (
              <PencilLoader label="Carregando matrículas" />
            ) : enrollments.length === 0 ? (
              <p className="text-sm text-slate-muted">Nenhuma matrícula registrada.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {enrollments.map((enrollment) => (
                  <li
                    key={enrollment.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-chalk px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-dark">
                        {classroomNameById.get(enrollment.classroomId) ?? 'Turma'}
                      </p>
                      <p className="text-xs text-slate-muted">
                        Desde {formatDate(enrollment.startDate)}
                        {enrollment.endDate && ` até ${formatDate(enrollment.endDate)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusDot
                        active={enrollment.status === 'active'}
                        activeLabel="Vigente"
                        inactiveLabel="Encerrada"
                        className="text-sm text-slate-mid"
                      />
                      <Button
                        variant={enrollment.status === 'active' ? 'danger' : 'primary'}
                        size="sm"
                        leftIcon={
                          enrollment.status === 'active' ? (
                            <HiOutlineArchiveBox className="h-4 w-4" />
                          ) : (
                            <HiOutlineArrowPath className="h-4 w-4" />
                          )
                        }
                        isLoading={
                          enrollmentStatusMutation.isPending &&
                          enrollmentStatusMutation.variables?.id === enrollment.id
                        }
                        disabled={enrollment.status !== 'active' && currentClassroomId !== null}
                        onClick={() =>
                          enrollment.status === 'active'
                            ? setToEndEnrollment(enrollment)
                            : enrollmentStatusMutation.mutate(enrollment)
                        }
                      >
                        {enrollment.status === 'active' ? 'Encerrar' : 'Reativar'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {GUARDIAN_FEATURE_ENABLED && (
          <Card>
            <h2 className="mb-3 text-sm font-medium text-slate-dark">Responsáveis vinculados</h2>
            {guardianLinksQuery.isLoading ? (
              <PencilLoader label="Carregando responsáveis" />
            ) : guardianLinks.length === 0 ? (
              <p className="text-sm text-slate-muted">Nenhum responsável vinculado ainda.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {guardianLinks.map((link) => (
                  <li key={link.id} className="rounded-lg bg-chalk px-3 py-2">
                    <p className="text-sm font-medium text-slate-dark">
                      {link.guardianName ?? 'Responsável'}
                    </p>
                    {link.guardianEmail && (
                      <p className="text-xs text-slate-muted">{link.guardianEmail}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          )}
        </div>

        <StudentFormModal
          isOpen={editing}
          onClose={() => setEditing(false)}
          student={student}
          classroomOptions={classroomOptions}
          currentClassroomId={currentClassroomId}
          onSubmit={async (values) => {
            await updateMutation.mutateAsync(values)
          }}
        />

        <EnrollmentFormModal
          isOpen={enrollmentModalOpen}
          onClose={() => setEnrollmentModalOpen(false)}
          onSubmit={handleEnrollmentSubmit}
          classroomOptions={classroomOptions}
          fixedStudent={{ id: student.id, name: student.name }}
        />

        <ConfirmDialog
          isOpen={toEndEnrollment !== null}
          title="Encerrar matrícula"
          description={
            <>
              A matrícula de <strong className="text-slate-dark">{student.name}</strong> em{' '}
              <strong className="text-slate-dark">
                {toEndEnrollment ? (classroomNameById.get(toEndEnrollment.classroomId) ?? 'turma') : ''}
              </strong>{' '}
              será encerrada. O aluno deixará de aparecer para o professor da turma.
            </>
          }
          confirmLabel="Encerrar"
          isLoading={enrollmentStatusMutation.isPending}
          onConfirm={() => toEndEnrollment && enrollmentStatusMutation.mutate(toEndEnrollment)}
          onClose={() => setToEndEnrollment(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
