// Config de "abas visíveis" do espaço de trabalho da Turma (seção 6 da
// especificação) — mesmo padrão já usado em NAV_BY_ROLE (navigation.tsx):
// trazer uma tela de volta é mudar `visible` aqui, nunca reconstruir a
// tela. As rotas continuam existindo e funcionando normalmente mesmo com
// `visible: false`; só saem da lista secundária deste hub.
export interface ClassroomWorkspaceLegacyTab {
  key: string
  label: string
  description: string
  path: (classroomId: string) => string
  visible: boolean
}

export const CLASSROOM_WORKSPACE_LEGACY_TABS: ClassroomWorkspaceLegacyTab[] = [
  {
    key: 'growth-map',
    label: 'Mapa de crescimento',
    description: 'Estágio de cada aluno por Campo de Experiência',
    path: (classroomId) => `/my-classrooms/${classroomId}/mapa-de-crescimento`,
    visible: false,
  },
  {
    key: 'sheet',
    label: 'Ficha da turma',
    description: 'Folha para impressão, uso em papel na sala',
    path: (classroomId) => `/my-classrooms/${classroomId}/ficha`,
    visible: false,
  },
  {
    key: 'portfolios',
    label: 'Portfólios em lote',
    description: 'Portfólio individual de todos os alunos de uma vez',
    path: (classroomId) => `/my-classrooms/${classroomId}/portfolios`,
    visible: false,
  },
]
