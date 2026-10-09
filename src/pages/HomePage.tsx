import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, Link } from 'react-router-dom'
import {
  HiOutlineBell,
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
import { PageContainer, PageTransition } from '@/components/layout'
import { TodayHighlights, type TodayHighlightItem } from '@/components/data/TodayHighlights'
import { SetupChecklist } from '@/components/data/SetupChecklist'
import { useAuth } from '@/hooks/useAuth'
import { listMyChildren } from '@/services/myChildrenService'
import { getPendingConfirmationCount } from '@/services/myAnnouncementsService'
import { listStudents } from '@/services/studentsService'
import { listTeachers } from '@/services/teachersService'
import { listPedagogues } from '@/services/pedagoguesService'
import { listAllMyStudents } from '@/services/myClassroomsService'
import { listAnnouncements, type Announcement } from '@/services/announcementsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { listClassrooms } from '@/services/classroomsService'
import { listEnrollments } from '@/services/enrollmentsService'
import { fetchReportSubmissionStats } from '@/services/reportSubmissionsService'
import { listMyReportSubmissions, type MyReportSubmission } from '@/services/myReportSubmissionsService'
import { findBirthdaysThisWeek, findBirthdaysToday } from '@/utils/birthdays'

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

// Aviso "bem explícito" pedido pro Professor quando um relatório é
// devolvido — o banner sozinho (TodayHighlights) já não é discreto, mas
// não é dispensável; o modal (ReturnedReportsModal, abaixo) é a segunda
// camada, mais difícil de ignorar ao entrar. Link direto pra onde reenviar.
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

// Modal ao entrar, junto do banner (pedido explícito: "os dois"). Dispensável
// nesta visita — fecha via estado local, nunca localStorage — porque precisa
// voltar a aparecer sozinho na próxima visita enquanto o relatório continuar
// devolvido; "lembrar que já fechei" permanentemente reproduziria o mesmo
// problema de aviso que passa despercebido que motivou o pedido.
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

// Grid da Home: 2 colunas no mobile, 3-4 no desktop (seção 1.1 do plano de
// acessibilidade) — diferente do CardGrid de listas de registro, que é
// 1 coluna no mobile de propósito (lê parágrafo). Aqui os cards são curtos
// e a tela de entrada ganha mais com densidade do que com respiro.
const GRID_CLASSES = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'

interface QuickAction {
  label: string
  to: string
  icon: ReactNode
}

// Atalhos pras tarefas mais frequentes do dia a dia, direto na Início —
// sem eles, chegar em "criar algo" sempre passa por abrir a tela de lista
// primeiro, mesmo pra quem já sabe exatamente o que quer fazer.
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

  // Só 'pending' e 'returned' pedem uma ação do professor agora — 'submitted'
  // e 'in_review' já saíram das mãos dele, estão com quem revisa.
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
        <NavCard
          to="/registros/novo"
          icon={<HiOutlinePencilSquare />}
          title="Novo registro"
          description="Registrar observação pedagógica"
        />
        <NavCard
          to="/my-classrooms"
          icon={<HiOutlineRectangleStack />}
          title="Minhas turmas"
          description="Alunos e turmas vigentes"
        />
        <NavCard
          to="/records"
          icon={<HiOutlineBookOpen />}
          title="Meus registros"
          description="Observações já registradas"
        />
        <NavCard
          to="/comunicados"
          icon={<HiOutlineBell />}
          title="Comunicados"
          description="Avisos para suas turmas"
        />
        <NavCard
          to="/meus-relatorios"
          icon={<HiOutlineClipboardDocumentCheck />}
          title="Meus relatórios"
          description="Entregas de ciclo por turma"
          badge={
            awaitingMyAction > 0 ? <Badge variant="highlight">{awaitingMyAction}</Badge> : undefined
          }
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

  // pageSize maior que o necessário só pra contagem porque também alimenta
  // o cálculo de aniversariantes — evita uma segunda chamada à mesma rota.
  const studentsQuery = useQuery({
    queryKey: ['students', 'lookup', 'active'],
    queryFn: () => listStudents({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'count'],
    queryFn: () => listTeachers({ pageSize: 1 }),
  })
  // Atalho "Usuários" mostra o total combinado (Professor + Pedagogo) —
  // as duas telas viraram uma só (ver UsersPage).
  const pedagoguesCountQuery = useQuery({
    queryKey: ['pedagogues', 'count'],
    queryFn: () => listPedagogues({ pageSize: 1 }),
  })
  const statsQuery = useQuery({
    queryKey: ['report-submissions', 'stats'],
    queryFn: () => fetchReportSubmissionStats(),
  })
  const announcementsQuery = useQuery({
    queryKey: ['announcements', 'lookup'],
    queryFn: () => listAnnouncements({ pageSize: LOOKUP_SIZE }),
  })
  // Contagens leves (pageSize 1) só pra saber se a escola já passou de cada
  // passo — não precisamos dos dados, só do `meta.total`. Desabilitadas
  // assim que a checklist já estiver completa/ocultada, pra não continuar
  // gastando 3 requests por visita à Início numa escola já em uso.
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
      label: 'Criar um ciclo letivo',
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
      label: 'Convidar um professor',
      done: (teachersQuery.data?.meta.total ?? 0) > 0,
      to: '/team',
    },
    {
      label: 'Matricular um aluno numa turma',
      done: (enrollmentsCountQuery.data?.meta.total ?? 0) > 0,
      to: '/students',
    },
  ]
  // Só mostra enquanto os dados já chegaram e falta pelo menos um passo —
  // nada de piscar a checklist e sumir com ela num primeiro render sem
  // dado nenhum ainda.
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
          { label: 'Nova matrícula', to: '/students', icon: <HiOutlinePlus /> },
        ]}
      />
      <div className={GRID_CLASSES}>
      <NavCard
        to="/classrooms"
        icon={<HiOutlineRectangleStack />}
        title="Turmas"
        description="Organização das turmas da escola"
        badge={
          studentsQuery.data ? (
            <Badge variant="tag">{studentsQuery.data.meta.total} alunos</Badge>
          ) : undefined
        }
      />
      <NavCard
        to="/team"
        icon={<HiOutlineUserPlus />}
        title="Usuários"
        description="Professores e pedagogos da escola"
        badge={
          teachersQuery.data && pedagoguesCountQuery.data ? (
            <Badge variant="tag">
              {teachersQuery.data.meta.total + pedagoguesCountQuery.data.meta.total}
            </Badge>
          ) : undefined
        }
      />
      <NavCard
        to="/report-cycles"
        icon={<HiOutlineClipboardDocumentCheck />}
        title="Relatórios"
        description="Ciclos e entregas dos professores"
        badge={
          statsQuery.data && statsQuery.data.awaitingReview > 0 ? (
            <Badge variant="highlight">{statsQuery.data.awaitingReview}</Badge>
          ) : undefined
        }
      />
      <NavCard
        to="/dashboard"
        icon={<HiOutlineChartBar />}
        title="Métricas"
        description="Painel consolidado da escola"
      />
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
    </div>
  )
}

function PrincipalHome() {
  const statsQuery = useQuery({
    queryKey: ['report-submissions', 'stats'],
    queryFn: () => fetchReportSubmissionStats(),
  })

  // Sem resumo de aniversariantes aqui de propósito: `GET /students` é
  // exclusivo do Coordenador (RBAC), e o Diretor nunca deveria ver
  // identidade individual de aluno mesmo que o endpoint permitisse (mesma
  // regra já aplicada em "Alunos sem registro" nas Métricas, que soma por
  // turma sem nomear ninguém).
  return (
    <>
      <QuickActions
        actions={[
          {
            label: 'Novo ciclo de relatório',
            to: '/report-cycles/novo',
            icon: <HiOutlinePlus />,
          },
        ]}
      />
      <div className={GRID_CLASSES}>
        <NavCard
          to="/report-cycles"
          icon={<HiOutlineClipboardDocumentCheck />}
          title="Painel de relatórios"
          description="Criar ciclos e acompanhar entregas"
          badge={
            statsQuery.data?.deliveryRate != null ? (
              <Badge variant="success">{statsQuery.data.deliveryRate}% entregue</Badge>
            ) : undefined
          }
        />
        <NavCard
          to="/dashboard"
          icon={<HiOutlineChartBar />}
          title="Dashboard geral"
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

// Tela inicial pós-login: cards grandes por perfil, não uma listagem
// (seção 1.1 do plano de acessibilidade) — cada card é a porta de entrada
// para a ação principal daquele papel, com ícone e descrição claros para
// quem tem pouca familiaridade com o sistema.
export function HomePage() {
  const { user } = useAuth()

  if (!user) return null

  return (
    <PageTransition>
      <PageContainer width="content">
        <header className="mb-5 hidden lg:block">
          <h1 className="text-title font-medium text-slate-dark">Início</h1>
          <p className="text-sm text-slate-mid">Escolha o que deseja fazer.</p>
        </header>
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
