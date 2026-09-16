import type { ReactNode } from 'react'
import {
  HiOutlineBell,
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

// Separado de AppLayout.tsx de propósito: Fast Refresh do Vite só funciona
// de verdade quando um arquivo exporta só componentes — misturar
// NAV_BY_ROLE/activeKeyFor (dados/função) com o componente AppLayout nesse
// mesmo arquivo fazia o hot-reload cair pra reload completo da página a
// cada edição.

export interface NavEntry {
  key: string
  label: string
  path: string
  icon: ReactNode
  // Rotas de uma feature que vivem sob um prefixo de URL diferente do item
  // de menu (ex.: "Alunos" é /students, mas o detalhe do aluno é /alunos/:id
  // — nomes em português nas rotas específicas, inglês no resto). Sem isso,
  // essas telas não casam com nenhum item e o menu cai pro "Início" por
  // padrão, desorientando quem navega pelo menu lateral.
  matchPaths?: string[]
}

export const HOME_ENTRY: NavEntry = {
  key: 'home',
  label: 'Início',
  path: '/',
  icon: <HiOutlineHome />,
}

// Navegação por papel. Só a coordenação tem telas de negócio nesta fatia;
// os demais papéis veem apenas o Início até suas telas serem construídas.
export const NAV_BY_ROLE: Record<UserRole, NavEntry[]> = {
  coordinator: [
    HOME_ENTRY,
    { key: 'academic-years', label: 'Ciclos', path: '/academic-years', icon: <HiOutlineCalendarDays /> },
    { key: 'classrooms', label: 'Turmas', path: '/classrooms', icon: <HiOutlineRectangleStack /> },
    {
      key: 'students',
      label: 'Alunos',
      path: '/students',
      icon: <HiOutlineUserGroup />,
      matchPaths: ['/alunos'],
    },
    { key: 'enrollments', label: 'Matrículas', path: '/enrollments', icon: <HiOutlineClipboardDocumentList /> },
    { key: 'guardian-links', label: 'Responsáveis', path: '/guardian-links', icon: <HiOutlineUsers /> },
    {
      key: 'announcements',
      label: 'Comunicados',
      path: '/announcements',
      icon: <HiOutlineBell />,
      matchPaths: ['/comunicados'],
    },
    { key: 'team', label: 'Equipe', path: '/team', icon: <HiOutlineUserPlus /> },
    { key: 'pedagogues', label: 'Pedagogos', path: '/pedagogos', icon: <HiOutlineUserPlus /> },
    { key: 'teacher-assignments', label: 'Atribuições', path: '/teacher-assignments', icon: <HiOutlineLink /> },
    {
      key: 'report-cycles',
      label: 'Relatórios',
      path: '/report-cycles/turmas',
      icon: <HiOutlineClipboardDocumentCheck />,
      // Continua batendo o menu quando entrar num ciclo específico
      // (/report-cycles/:id) a partir da tela por turma — mesmo prefixo,
      // só a raiz da navegação mudou de "lista de ciclos" pra "por turma".
      matchPaths: ['/report-cycles'],
    },
    { key: 'dashboard', label: 'Métricas', path: '/dashboard', icon: <HiOutlineChartBar /> },
    {
      key: 'identity',
      label: 'Identidade',
      path: '/identidade',
      icon: <HiOutlineBuildingLibrary />,
    },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
  ],
  teacher: [
    HOME_ENTRY,
    {
      key: 'my-classrooms',
      label: 'Turmas',
      path: '/my-classrooms',
      icon: <HiOutlineRectangleStack />,
      // /avaliacao/:studentId/relatorio é rota de topo (não vive sob
      // /my-classrooms na URL), mas é alcançada a partir da turma — sem
      // isso, nenhum item do menu casava com essa rota e a barra lateral
      // caía pro "Início" por padrão, mesmo estando em outra tela.
      matchPaths: ['/avaliacao'],
    },
    {
      key: 'records',
      label: 'Registros',
      path: '/records',
      icon: <HiOutlineClipboardDocumentList />,
      matchPaths: ['/registros', '/relatorio'],
    },
    { key: 'announcements', label: 'Comunicados', path: '/comunicados', icon: <HiOutlineBell /> },
    {
      key: 'my-report-submissions',
      label: 'Relatórios',
      path: '/meus-relatorios',
      icon: <HiOutlineClipboardDocumentCheck />,
    },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
  ],
  guardian: [
    HOME_ENTRY,
    { key: 'timeline', label: 'Acompanhamento', path: '/timeline', icon: <HiOutlineSparkles /> },
    { key: 'my-announcements', label: 'Comunicados', path: '/my-announcements', icon: <HiOutlineBell /> },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
    { key: 'profile', label: 'Perfil', path: '/perfil', icon: <HiOutlineUserCircle /> },
  ],
  support: [
    HOME_ENTRY,
    { key: 'coordinators', label: 'Coordenadores', path: '/support/coordinators', icon: <HiOutlineUserPlus /> },
    { key: 'schools', label: 'Escolas', path: '/support/schools', icon: <HiOutlineBuildingLibrary /> },
    { key: 'support-accounts', label: 'Contas de Suporte', path: '/support/accounts', icon: <HiOutlineShieldCheck /> },
    { key: 'audit-logs', label: 'Auditoria', path: '/support/audit-logs', icon: <HiOutlineDocumentMagnifyingGlass /> },
    { key: 'error-logs', label: 'Erros', path: '/support/error-logs', icon: <HiOutlineExclamationTriangle /> },
    { key: 'maintenance', label: 'Manutenção', path: '/support/maintenance', icon: <HiOutlineWrenchScrewdriver /> },
  ],
  // Pedagogo: escopo enxuto de propósito (seção 2.1 do pedido) — só vê e
  // aprova relatórios da própria escola, nada de Alunos/Turmas/Equipe.
  pedagogue: [
    HOME_ENTRY,
    {
      key: 'report-cycles',
      label: 'Relatórios',
      path: '/report-cycles/turmas',
      icon: <HiOutlineClipboardDocumentCheck />,
      matchPaths: ['/report-cycles'],
    },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
  ],
  // Diretor: nível institucional, nunca vê registro pedagógico individual
  // (RBAC do Bloco 2) — por isso não herda nada da navegação do
  // Coordenador além de Relatórios, que é onde as duas visões se encontram.
  principal: [
    HOME_ENTRY,
    { key: 'report-cycles', label: 'Relatórios', path: '/report-cycles', icon: <HiOutlineClipboardDocumentCheck /> },
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: <HiOutlineChartBar /> },
    {
      key: 'calendar',
      label: 'Calendário',
      path: '/calendario',
      icon: <HiOutlineCalendarDays />,
    },
  ],
}

function matchesEntry(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function activeKeyFor(pathname: string, entries: NavEntry[]): string {
  // Casa a rota mais específica primeiro (ex.: '/students/123' → 'students'),
  // incluindo os prefixos extras de `matchPaths` de cada item.
  const candidates = entries.flatMap((entry) => [
    { entry, path: entry.path },
    ...(entry.matchPaths ?? []).map((path) => ({ entry, path })),
  ])
  const match = candidates
    .sort((a, b) => b.path.length - a.path.length)
    .find((candidate) => matchesEntry(pathname, candidate.path))
  return match?.entry.key ?? HOME_ENTRY.key
}
