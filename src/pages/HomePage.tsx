import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, Link } from 'react-router-dom'
import {
  HiOutlineBell,
  HiOutlineBellAlert,
  HiOutlineBookOpen,
  HiOutlineCake,
  HiOutlineChartBar,
  HiOutlineClipboardDocumentCheck,
  HiOutlineDocumentMagnifyingGlass,
  HiOutlineExclamationTriangle,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineRectangleStack,
  HiOutlineSparkles,
  HiOutlineUserPlus,
} from 'react-icons/hi2'
import { Badge, Button, Modal, NavCard } from '@/components/ui'
import { PageContainer, PageHeader, PageTransition } from '@/components/layout'
import { TodayHighlights, type TodayHighlightItem } from '@/components/data/TodayHighlights'
import { SetupChecklist } from '@/components/data/SetupChecklist'
import { useAuth } from '@/hooks/useAuth'
import { listMyChildren } from '@/services/myChildrenService'
import { getPendingConfirmationCount } from '@/services/myAnnouncementsService'
import { listStudents } from '@/services/studentsService'
import { listTeachers } from '@/services/teachersService'
import { listPedagogues } from '@/services/pedagoguesService'
import { listPrincipals } from '@/services/principalsService'
import { listAllMyStudents } from '@/services/myClassroomsService'
import { listAnnouncements, type Announcement } from '@/services/announcementsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { listClassrooms } from '@/services/classroomsService'
import { listEnrollments } from '@/services/enrollmentsService'
import { fetchReportSubmissionStats } from '@/services/reportSubmissionsService'
import { fetchActiveAttendanceAlertCount } from '@/services/attendanceAlertsService'
import { listMyReportSubmissions, type MyReportSubmission } from '@/services/myReportSubmissionsService'
import { findBirthdaysThisWeek, findBirthdaysToday } from '@/utils/birthdays'
import { COORDINATOR_METRICS_ENABLED, RECORDS_FEATURE_ENABLED } from '@/utils/featureFlags'

const SETUP_CHECKLIST_DISMISSED_KEY = 'pp.setup-checklist-dismissed'

const LOOKUP_SIZE = 100

function buildBirthdayHighlight(
  students: { id: string; name: string; dateOfBirth: string }[],
): TodayHighlightItem | null {
  const today = findBirthdaysToday(students)
  if (today.length > 0) {
    return {
      icon: <HiOutlineCake />,
      text: (
        <>
          Hoje é aniversário de{' '}
          <strong className="font-medium">{today.map((item) => item.name).join(', ')}</strong>!
        </>
      ),
    }
  }
  const thisWeek = findBirthdaysThisWeek(students)
  if (thisWeek.length > 0) {
    return {
      icon: <HiOutlineCake />,
      text: (
        <>
          Aniversário esta semana:{' '}
          <strong className="font-medium">{thisWeek.map((item) => item.name).join(', ')}</strong>.
        </>
      ),
    }
  }
  return null
}

function buildPendingConfirmationHighlight(announcements: Announcement[]): TodayHighlightItem | null {
  const pending = announcements.filter(
    (item) =>
      item.requiresConfirmation &&
      item.confirmationProgress &&
      item.confirmationProgress.confirmedCount < item.confirmationProgress.totalCount,
  )
  if (pending.length === 0) return null
  return {
    icon: <HiOutlineBell />,
    text: (
      <>
        <strong className="font-medium">{pending.length}</strong> comunicado(s) aguardando
        confirmação de responsáveis.
      </>
    ),
  }
}

function buildReturnedReportsHighlight(count: number): TodayHighlightItem | null {
  if (count === 0) return null
  return {
    icon: <HiOutlineExclamationTriangle />,
    text: (
      <>
        <strong className="font-medium">{count}</strong> relatório(s) devolvido(s) — precisa
        corrigir e reenviar.{' '}
        <Link to="/meus-relatorios" className="font-medium text-chalkboard underline">
          Ver relatórios
        </Link>
      </>
    ),
  }
}

// Fecha só nesta visita (estado local, nunca localStorage): reaparece enquanto o relatório seguir devolvido.
function ReturnedReportsModal({
  submissions,
  onClose,
}: {
  submissions: MyReportSubmission[]
  onClose: () => void
}) {
  const navigate = useNavigate()

  return (
    <Modal
      isOpen={submissions.length > 0}
      onClose={onClose}
      title="Relatório devolvido"
      icon={<HiOutlineExclamationTriangle />}
      tone="red"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Depois
          </Button>
          <Button
            onClick={() => {
              onClose()
              navigate('/meus-relatorios')
            }}
          >
            Corrigir agora
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-mid">
          {submissions.length === 1
            ? 'Um relatório seu foi devolvido e precisa de ajuste:'
            : `${submissions.length} relatórios seus foram devolvidos e precisam de ajuste:`}
        </p>
        {submissions.map((submission) => (
          <div
            key={submission.id}
            className="rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2"
          >
            <p className="text-sm font-medium text-slate-dark">{submission.reportCycleTitle}</p>
            {submission.returnReason && (
              <p className="mt-1 text-xs text-crayon-red">{submission.returnReason}</p>
            )}
          </div>
        ))}
      </div>
    </Modal>
  )
}

// 2 colunas no mobile: cards curtos, a tela de entrada ganha com densidade.
const GRID_CLASSES = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'

interface QuickAction {
  label: string
  to: string
  icon: ReactNode
}

function QuickActions({ actions }: { actions: QuickAction[] }) {
  const navigate = useNavigate()
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {actions.map((action) => (
        <Button
          key={action.to}
          variant="secondary"
          size="sm"
          leftIcon={action.icon}
          onClick={() => navigate(action.to)}
        >
          {action.label}
        </Button>
      ))}
    </div>
  )
}

// Mesmo cartão para quem acompanha as faltas: o selo mostra quantos alertas estão ativos.
function AttendanceAlertsNavCard() {
  const countQuery = useQuery({
    queryKey: ['attendance-alerts', 'count'],
    queryFn: fetchActiveAttendanceAlertCount,
  })
  const count = countQuery.data ?? 0
  return (
    <NavCard
      to="/alertas-de-faltas"
      icon={<HiOutlineBellAlert />}
      title="Alertas de faltas"
      description="Alunos com muitas faltas, com o telefone da família"
      badge={count > 0 ? <Badge variant="danger">{count}</Badge> : undefined}
    />
  )
}

function TeacherHome() {
  const [returnedModalDismissed, setReturnedModalDismissed] = useState(false)
  const studentsQuery = useQuery({
    queryKey: ['my-classrooms', 'students'],
    queryFn: listAllMyStudents,
  })
  const announcementsQuery = useQuery({
    queryKey: ['announcements', 'lookup'],
    queryFn: () => listAnnouncements({ pageSize: LOOKUP_SIZE }),
  })
  const reportSubmissionsQuery = useQuery({
    queryKey: ['my-report-submissions'],
    queryFn: () => listMyReportSubmissions({ pageSize: LOOKUP_SIZE }),
  })

  const returnedReports = (reportSubmissionsQuery.data?.data ?? []).filter(
    (item) => item.status === 'returned',
  )

  const highlights = [
    buildReturnedReportsHighlight(returnedReports.length),
    buildBirthdayHighlight(studentsQuery.data ?? []),
    buildPendingConfirmationHighlight(announcementsQuery.data?.data ?? []),
  ].filter((item): item is TodayHighlightItem => item !== null)

  // Só 'pending' e 'returned' pedem ação do professor; o resto está com quem revisa.
  const awaitingMyAction = (reportSubmissionsQuery.data?.data ?? []).filter(
    (item) => item.status === 'pending' || item.status === 'returned',
  ).length

  return (
    <>
      {!returnedModalDismissed && (
        <ReturnedReportsModal
          submissions={returnedReports}
          onClose={() => setReturnedModalDismissed(true)}
        />
      )}
      <TodayHighlights items={highlights} />
      <div className={GRID_CLASSES}>
        {RECORDS_FEATURE_ENABLED && (
          <NavCard
            to="/registros/novo"
            icon={<HiOutlinePencilSquare />}
            title="Novo registro"
            description="Registrar observação pedagógica"
          />
        )}
        <NavCard
          to="/my-classrooms"
          icon={<HiOutlineRectangleStack />}
          title="Minhas turmas"
          description="Alunos e turmas vigentes"
        />
        <AttendanceAlertsNavCard />
        {RECORDS_FEATURE_ENABLED && (
          <NavCard
            to="/records"
            icon={<HiOutlineBookOpen />}
            title="Meus registros"
            description="Observações já registradas"
          />
        )}
        <NavCard
          to="/meus-relatorios"
          icon={<HiOutlineClipboardDocumentCheck />}
          title="Meus relatórios"
          description="Entregas por etapa e turma"
          badge={
            awaitingMyAction > 0 ? <Badge variant="highlight">{awaitingMyAction}</Badge> : undefined
          }
        />
        <NavCard
          to="/comunicados"
          icon={<HiOutlineBell />}
          title="Comunicados"
          description="Avisos para suas turmas"
        />
      </div>
    </>
  )
}

function GuardianHome() {
  const childrenQuery = useQuery({ queryKey: ['my-children'], queryFn: listMyChildren })
  const pendingQuery = useQuery({
    queryKey: ['my-announcements', 'pending-count'],
    queryFn: getPendingConfirmationCount,
  })

  const children = childrenQuery.data ?? []

  return (
    <div className={GRID_CLASSES}>
      {children.map((child) => (
        <NavCard
          key={child.id}
          to={`/timeline?studentIds=${child.id}`}
          icon={<HiOutlineSparkles />}
          title={`Timeline de ${child.name}`}
          description="Acompanhamento pedagógico"
        />
      ))}
      <NavCard
        to="/my-announcements"
        icon={<HiOutlineBell />}
        title="Comunicados"
        description="Avisos da escola"
        badge={
          pendingQuery.data && pendingQuery.data > 0 ? (
            <Badge variant="highlight">{pendingQuery.data}</Badge>
          ) : undefined
        }
      />
    </div>
  )
}

function CoordinatorHome() {
  const [checklistDismissed, setChecklistDismissed] = useState(
    () => window.localStorage.getItem(SETUP_CHECKLIST_DISMISSED_KEY) === '1',
  )

  // pageSize maior porque também alimenta os aniversariantes (evita uma segunda chamada).
  const studentsQuery = useQuery({
    queryKey: ['students', 'lookup', 'active'],
    queryFn: () => listStudents({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'count'],
    queryFn: () => listTeachers({ pageSize: 1 }),
  })
  const pedagoguesCountQuery = useQuery({
    queryKey: ['pedagogues', 'count'],
    queryFn: () => listPedagogues({ pageSize: 1 }),
  })
  const activeClassroomsQuery = useQuery({
    queryKey: ['classrooms', 'count', 'active'],
    queryFn: () => listClassrooms({ pageSize: 1, status: 'active' }),
  })
  const principalsCountQuery = useQuery({
    queryKey: ['principals', 'count'],
    queryFn: () => listPrincipals({ pageSize: 1 }),
  })
  const statsQuery = useQuery({
    queryKey: ['report-submissions', 'stats'],
    queryFn: () => fetchReportSubmissionStats(),
  })
  const announcementsQuery = useQuery({
    queryKey: ['announcements', 'lookup'],
    queryFn: () => listAnnouncements({ pageSize: LOOKUP_SIZE }),
  })
  // pageSize 1: só o meta.total importa; desligadas quando a checklist some.
  const checklistEnabled = !checklistDismissed
  const academicYearsCountQuery = useQuery({
    queryKey: ['academic-years', 'count'],
    queryFn: () => listAcademicYears({ pageSize: 1 }),
    enabled: checklistEnabled,
  })
  const classroomsCountQuery = useQuery({
    queryKey: ['classrooms', 'count'],
    queryFn: () => listClassrooms({ pageSize: 1 }),
    enabled: checklistEnabled,
  })
  const enrollmentsCountQuery = useQuery({
    queryKey: ['enrollments', 'count'],
    queryFn: () => listEnrollments({ pageSize: 1 }),
    enabled: checklistEnabled,
  })

  const highlights = [
    buildBirthdayHighlight(studentsQuery.data?.data ?? []),
    buildPendingConfirmationHighlight(announcementsQuery.data?.data ?? []),
  ].filter((item): item is TodayHighlightItem => item !== null)

  const setupSteps = [
    {
      label: 'Criar o ano letivo',
      done: (academicYearsCountQuery.data?.meta.total ?? 0) > 0,
      to: '/academic-years',
    },
    {
      label: 'Criar uma turma',
      done: (classroomsCountQuery.data?.meta.total ?? 0) > 0,
      to: '/classrooms',
    },
    {
      label: 'Cadastrar um aluno',
      done: (studentsQuery.data?.meta.total ?? 0) > 0,
      to: '/students',
    },
    {
      label: 'Criar a conta de um professor',
      done: (teachersQuery.data?.meta.total ?? 0) > 0,
      to: '/team',
    },
    {
      label: 'Matricular um aluno numa turma',
      done: (enrollmentsCountQuery.data?.meta.total ?? 0) > 0,
      to: '/students',
    },
  ]
  const setupQueriesLoaded =
    academicYearsCountQuery.isSuccess &&
    classroomsCountQuery.isSuccess &&
    studentsQuery.isSuccess &&
    teachersQuery.isSuccess &&
    enrollmentsCountQuery.isSuccess
  const showChecklist =
    checklistEnabled && setupQueriesLoaded && setupSteps.some((step) => !step.done)

  const dismissChecklist = () => {
    window.localStorage.setItem(SETUP_CHECKLIST_DISMISSED_KEY, '1')
    setChecklistDismissed(true)
  }

  return (
    <>
      {showChecklist && <SetupChecklist steps={setupSteps} onDismiss={dismissChecklist} />}
      <TodayHighlights items={highlights} />
      <QuickActions
        actions={[
          { label: 'Novo comunicado', to: '/comunicados/novo', icon: <HiOutlinePlus /> },
          { label: 'Novo aluno', to: '/students?novo=1', icon: <HiOutlinePlus /> },
        ]}
      />
      <div className={GRID_CLASSES}>
      <NavCard
        to="/classrooms"
        icon={<HiOutlineRectangleStack />}
        title="Turmas"
        description="Turmas da escola, com professor e alunos de cada uma"
        badge={
          activeClassroomsQuery.data ? (
            <Badge variant="tag">
              {activeClassroomsQuery.data.meta.total}{' '}
              {activeClassroomsQuery.data.meta.total === 1 ? 'turma' : 'turmas'}
            </Badge>
          ) : undefined
        }
      />
      <NavCard
        to="/team"
        icon={<HiOutlineUserPlus />}
        title="Equipe"
        description="Contas de professores, pedagogos e diretores"
        badge={
          teachersQuery.data && pedagoguesCountQuery.data && principalsCountQuery.data ? (
            <Badge variant="tag">
              {teachersQuery.data.meta.total +
                pedagoguesCountQuery.data.meta.total +
                principalsCountQuery.data.meta.total}
            </Badge>
          ) : undefined
        }
      />
      <NavCard
        to="/report-cycles/turmas"
        icon={<HiOutlineClipboardDocumentCheck />}
        title="Relatórios"
        description="Entregas dos professores, por turma e por etapa"
        badge={
          statsQuery.data && statsQuery.data.awaitingReview > 0 ? (
            <Badge variant="highlight">{statsQuery.data.awaitingReview}</Badge>
          ) : undefined
        }
      />
      <AttendanceAlertsNavCard />
      {COORDINATOR_METRICS_ENABLED && (
        <NavCard
          to="/dashboard"
          icon={<HiOutlineChartBar />}
          title="Indicadores"
          description="Painel consolidado da escola"
        />
      )}
      </div>
    </>
  )
}

function PedagogueHome() {
  const statsQuery = useQuery({
    queryKey: ['report-submissions', 'stats'],
    queryFn: () => fetchReportSubmissionStats(),
  })

  return (
    <div className={GRID_CLASSES}>
      <NavCard
        to="/report-cycles/turmas"
        icon={<HiOutlineClipboardDocumentCheck />}
        title="Relatórios"
        description="Relatórios de cada turma, por etapa"
        badge={
          statsQuery.data && statsQuery.data.awaitingReview > 0 ? (
            <Badge variant="highlight">{statsQuery.data.awaitingReview}</Badge>
          ) : undefined
        }
      />
      <AttendanceAlertsNavCard />
    </div>
  )
}

function PrincipalHome() {
  const statsQuery = useQuery({
    queryKey: ['report-submissions', 'stats'],
    queryFn: () => fetchReportSubmissionStats(),
  })

  // Sem aniversariantes para o Diretor: GET /students é só do Coordenador, e o Diretor não vê aluno individual.
  return (
    <>
      <div className={GRID_CLASSES}>
        <NavCard
          to="/report-cycles/turmas"
          icon={<HiOutlineClipboardDocumentCheck />}
          title="Relatórios"
          description="Acompanhar as entregas, por turma e por etapa"
          badge={
            statsQuery.data?.deliveryRate != null ? (
              <Badge variant="success">{statsQuery.data.deliveryRate}% entregue</Badge>
            ) : undefined
          }
        />
        <AttendanceAlertsNavCard />
        <NavCard
          to="/dashboard"
          icon={<HiOutlineChartBar />}
          title="Indicadores"
          description="Métricas institucionais"
        />
      </div>
    </>
  )
}

function SupportHome() {
  return (
    <div className={GRID_CLASSES}>
      <NavCard
        to="/support/audit-logs"
        icon={<HiOutlineDocumentMagnifyingGlass />}
        title="Auditoria"
        description="Histórico de ações do sistema"
      />
      <NavCard
        to="/support/error-logs"
        icon={<HiOutlineExclamationTriangle />}
        title="Erros"
        description="Falhas registradas"
      />
    </div>
  )
}

export function HomePage() {
  const { user } = useAuth()

  if (!user) return null

  return (
    <PageTransition>
      <PageContainer width="content">
        <PageHeader isMenuPage
          title="Início"
          subtitle="Escolha o que deseja fazer."
        />
        {user.role === 'teacher' && <TeacherHome />}
        {user.role === 'guardian' && <GuardianHome />}
        {user.role === 'coordinator' && <CoordinatorHome />}
        {user.role === 'pedagogue' && <PedagogueHome />}
        {user.role === 'principal' && <PrincipalHome />}
        {user.role === 'support' && <SupportHome />}
      </PageContainer>
    </PageTransition>
  )
}
