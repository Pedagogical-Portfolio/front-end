// Trazer uma aba de volta é mudar `visible`; as rotas continuam existindo.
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
