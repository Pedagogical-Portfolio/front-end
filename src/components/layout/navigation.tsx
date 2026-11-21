import type { ReactNode } from 'react'
import {
  HiOutlineBell,
  HiOutlineBellAlert,
  HiOutlineBuildingLibrary,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineClipboardDocumentCheck,
  HiOutlineClipboardDocumentList,
  HiOutlineDocumentMagnifyingGlass,
  HiOutlineExclamationTriangle,
  HiOutlineHome,
  HiOutlineLink,
  HiOutlineRectangleStack,
  HiOutlineShieldCheck,
  HiOutlineSparkles,
  HiOutlineUserCircle,
  HiOutlineUserGroup,
  HiOutlineUserPlus,
  HiOutlineUsers,
  HiOutlineWrenchScrewdriver,
} from 'react-icons/hi2'
import type { UserRole } from '@/services/authService'
import {
  COORDINATOR_METRICS_ENABLED,
  GUARDIAN_FEATURE_ENABLED,
  RECORDS_FEATURE_ENABLED,
} from '@/utils/featureFlags'

// Separado do AppLayout: o Fast Refresh do Vite só funciona em arquivo que exporta só componentes.

export interface NavEntry {
  key: string
  label: string
  path: string
  icon: ReactNode
  // Rotas da feature sob outro prefixo de URL; sem isso o menu cai no "Início".
  matchPaths?: string[]
}

// Fica de fora do menu do Professor: com ele a barra inferior do celular passaria de 5 itens e
// empurraria "Comunicados" para "Mais". O Professor chega pela tela inicial e pelo sino.
const ATTENDANCE_ALERTS_ENTRY: NavEntry = {
  key: 'attendance-alerts',
  label: 'Alertas de faltas',
  path: '/alertas-de-faltas',
  icon: <HiOutlineBellAlert />,
}

export const HOME_ENTRY: NavEntry = {
  key: 'home',
  label: 'Início',
  path: '/',
  icon: <HiOutlineHome />,
}

// Ordem única entre perfis: Início → Anos letivos → Turmas → Alunos → Equipe → Professores por turma → Relatórios → Indicadores → Calendário → Dados da escola → Comunicados.
export const NAV_BY_ROLE: Record<UserRole, NavEntry[]> = {
  coordinator: [
    HOME_ENTRY,
    { key: 'academic-years', label: 'Anos letivos', path: '/academic-years', icon: <HiOutlineCalendarDays /> },
    { key: 'classrooms', label: 'Turmas', path: '/classrooms', icon: <HiOutlineRectangleStack /> },
    {
      key: 'students',
      label: 'Alunos',
      path: '/students',
      icon: <HiOutlineUserGroup />,
      matchPaths: ['/alunos'],
    },
    ...(GUARDIAN_FEATURE_ENABLED
      ? [{ key: 'guardian-links', label: 'Responsáveis', path: '/guardian-links', icon: <HiOutlineUsers /> }]
      : []),
    { key: 'team', label: 'Equipe', path: '/team', icon: <HiOutlineUserPlus /> },
    { key: 'teacher-assignments', label: 'Professores por turma', path: '/teacher-assignments', icon: <HiOutlineLink /> },
    {
      key: 'report-cycles',
      label: 'Relatórios',
      path: '/report-cycles/turmas',
      icon: <HiOutlineClipboardDocumentCheck />,
      matchPaths: ['/report-cycles'],
    },
    ATTENDANCE_ALERTS_ENTRY,
    ...(COORDINATOR_METRICS_ENABLED
      ? [{ key: 'dashboard', label: 'Indicadores', path: '/dashboard', icon: <HiOutlineChartBar /> }]
      : []),
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
    {
      key: 'identity',
      label: 'Dados da escola',
      path: '/identidade',
      icon: <HiOutlineBuildingLibrary />,
    },
    {
      key: 'announcements',
      label: 'Comunicados',
      path: '/announcements',
      icon: <HiOutlineBell />,
      matchPaths: ['/comunicados'],
    },
  ],
  teacher: [
    HOME_ENTRY,
    {
      key: 'my-classrooms',
      label: 'Minhas turmas',
      path: '/my-classrooms',
      icon: <HiOutlineRectangleStack />,
      // /avaliacao é rota de topo, alcançada a partir da turma.
      matchPaths: ['/avaliacao'],
    },
    ...(RECORDS_FEATURE_ENABLED
      ? [
          {
            key: 'records',
            label: 'Registros',
            path: '/records',
            icon: <HiOutlineClipboardDocumentList />,
            matchPaths: ['/registros', '/relatorio'],
          },
        ]
      : []),
    {
      key: 'my-report-submissions',
      label: 'Meus relatórios',
      path: '/meus-relatorios',
      icon: <HiOutlineClipboardDocumentCheck />,
    },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
    { key: 'announcements', label: 'Comunicados', path: '/comunicados', icon: <HiOutlineBell /> },
  ],
  guardian: [
    HOME_ENTRY,
    { key: 'timeline', label: 'Acompanhamento', path: '/timeline', icon: <HiOutlineSparkles /> },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
    { key: 'profile', label: 'Perfil', path: '/perfil', icon: <HiOutlineUserCircle /> },
    { key: 'my-announcements', label: 'Comunicados', path: '/my-announcements', icon: <HiOutlineBell /> },
  ],
  support: [
    HOME_ENTRY,
    { key: 'coordinators', label: 'Coordenadores', path: '/support/coordinators', icon: <HiOutlineUserPlus /> },
    { key: 'support-users', label: 'Usuários', path: '/support/users', icon: <HiOutlineUsers /> },
    { key: 'schools', label: 'Escolas', path: '/support/schools', icon: <HiOutlineBuildingLibrary /> },
    { key: 'support-accounts', label: 'Contas de Suporte', path: '/support/accounts', icon: <HiOutlineShieldCheck /> },
    { key: 'audit-logs', label: 'Auditoria', path: '/support/audit-logs', icon: <HiOutlineDocumentMagnifyingGlass /> },
    { key: 'error-logs', label: 'Erros', path: '/support/error-logs', icon: <HiOutlineExclamationTriangle /> },
    { key: 'maintenance', label: 'Manutenção', path: '/support/maintenance', icon: <HiOutlineWrenchScrewdriver /> },
  ],
  pedagogue: [
    HOME_ENTRY,
    {
      key: 'report-cycles',
      label: 'Relatórios',
      path: '/report-cycles/turmas',
      icon: <HiOutlineClipboardDocumentCheck />,
      matchPaths: ['/report-cycles'],
    },
    ATTENDANCE_ALERTS_ENTRY,
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
  ],
  principal: [
    HOME_ENTRY,
    {
      key: 'report-cycles',
      label: 'Relatórios',
      path: '/report-cycles/turmas',
      icon: <HiOutlineClipboardDocumentCheck />,
      matchPaths: ['/report-cycles'],
    },
    ATTENDANCE_ALERTS_ENTRY,
    { key: 'dashboard', label: 'Indicadores', path: '/dashboard', icon: <HiOutlineChartBar /> },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
  ],
}

// Até 5 itens cabem na barra inferior; acima disso ficam 4 e o resto vai para "Mais".
const MOBILE_MAX_VISIBLE = 5

export function splitMobileEntries(entries: NavEntry[]): {
  visible: NavEntry[]
  overflow: NavEntry[]
} {
  if (entries.length <= MOBILE_MAX_VISIBLE) return { visible: entries, overflow: [] }
  return {
    visible: entries.slice(0, MOBILE_MAX_VISIBLE - 1),
    overflow: entries.slice(MOBILE_MAX_VISIBLE - 1),
  }
}

function matchesEntry(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function activeKeyFor(pathname: string, entries: NavEntry[]): string {
  const candidates = entries.flatMap((entry) => [
    { entry, path: entry.path },
    ...(entry.matchPaths ?? []).map((path) => ({ entry, path })),
  ])
  const match = candidates
    .sort((a, b) => b.path.length - a.path.length)
    .find((candidate) => matchesEntry(pathname, candidate.path))
  return match?.entry.key ?? HOME_ENTRY.key
}
