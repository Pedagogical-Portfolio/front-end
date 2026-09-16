import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineCheckCircle,
  HiOutlineClipboardDocumentCheck,
  HiOutlineDocumentText,
  HiOutlinePencilSquare,
  HiOutlineUserGroup,
  HiOutlineXCircle,
} from 'react-icons/hi2'
import { Avatar, Badge, Button, Card, EmptyState, PencilLoader, StatusDot } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  fetchStudent,
  updateStudent,
  type UpdateStudentInput,
} from '@/services/studentsService'
import { listEnrollments } from '@/services/enrollmentsService'
import { listGuardianLinks } from '@/services/guardianLinksService'
import { listClassrooms } from '@/services/classroomsService'
import { formatDate, formatDateOfBirth } from '@/utils/format'
import { StudentFormModal } from './StudentFormModal'

const LOOKUP_SIZE = 100

// Tela própria, não modal (Bloco 1.2): "detalhe de aluno" é exatamente o
// caso que a regra chama de "dados que o usuário precisa ler com atenção"
// — histórico de matrículas e responsáveis vinculados não cabe numa janela
// pequena. Editar os dados cadastrais continua no modal existente (só 3
// campos) — esta tela não duplica aquele formulário, só oferece o atalho.
export function StudentDetailPage() {
  const { studentId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)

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
    enabled: Boolean(studentId),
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

  const updateMutation = useMutation({
    mutationFn: (input: UpdateStudentInput) => updateStudent(studentId, input),
    onSuccess: () => {
      showToast({ message: 'Aluno atualizado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students', studentId] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar.',
        variant: 'error',
      }),
  })

  const student = studentQuery.data
  const enrollments = enrollmentsQuery.data?.data ?? []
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
                {/* Bolinha + texto, não badge cheio — mesmo tratamento de
                    "Ativo" usado em Turmas/Matrículas/Equipe/Atribuições
                    (auditoria de cores: um único status não pode ter dois
                    formatos visuais dependendo da tela). Badge cheio fica
                    reservado a pendência/alerta. */}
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
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HiOutlineDocumentText className="h-4 w-4" />}
              onClick={() => navigate(`/relatorio/${student.id}`)}
            >
              Portfólio pedagógico
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HiOutlineClipboardDocumentCheck className="h-4 w-4" />}
              onClick={() => navigate(`/avaliacao/${student.id}/relatorio`)}
            >
              Relatório oficial (BNCC)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
              onClick={() => setEditing(true)}
            >
              Editar
            </Button>
          </div>
        </header>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-sm font-medium text-slate-dark">Histórico de matrículas</h2>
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
                    <StatusDot
                      active={enrollment.status === 'active'}
                      activeLabel="Vigente"
                      inactiveLabel="Encerrada"
                      className="text-sm text-slate-mid"
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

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
        </div>

        <StudentFormModal
          isOpen={editing}
          onClose={() => setEditing(false)}
          student={student}
          onSubmit={async (values) => {
            await updateMutation.mutateAsync(values)
          }}
        />
      </PageContainer>
    </PageTransition>
  )
}
