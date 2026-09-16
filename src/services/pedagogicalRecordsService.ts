import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type RecordType = 'evaluative' | 'informative'

// Como a competência foi observada neste registro.
export type DevelopmentLevel = 'exploring' | 'developing' | 'consolidated'

export const DEVELOPMENT_LEVEL_LABELS: Record<DevelopmentLevel, string> = {
  exploring: 'Explorando',
  developing: 'Em desenvolvimento',
  consolidated: 'Consolidado',
}

// Tradução da escala para quem não é da área — o Responsável vê o rótulo
// pedagógico acompanhado de uma frase do dia a dia.
export const DEVELOPMENT_LEVEL_HINTS: Record<DevelopmentLevel, string> = {
  exploring: 'está começando a experimentar, com apoio do professor',
  developing: 'já consegue, e vai ganhando autonomia',
  consolidated: 'faz com autonomia no dia a dia',
}

// Selo por nível — mesma cor em todo lugar que mostra a escala (cartão de
// registro, legenda, mapa de crescimento). "Explorando" usava 'info' (azul)
// antes — fora da paleta da identidade visual e sem relação com nenhuma
// outra cor semântica do sistema (auditoria de cores); 'tag' mantém a
// escala em tons quentes, coerente com o preenchimento sólido equivalente
// em `growthMapVisuals.ts`.
export const DEVELOPMENT_LEVEL_BADGE_VARIANT: Record<
  DevelopmentLevel,
  'tag' | 'highlight' | 'success'
> = {
  exploring: 'tag',
  developing: 'highlight',
  consolidated: 'success',
}

// Competência observada, já com os dados do catálogo BNCC.
export interface ObservedCompetency {
  pedagogicalRecordId: string
  competencyId: string
  code: string
  description: string
  experienceField: string
  developmentLevel: DevelopmentLevel | null
}

export interface BnccObservationInput {
  competencyId: string
  developmentLevel?: DevelopmentLevel
}

export interface PedagogicalRecord {
  id: string
  description: string
  recordType: RecordType
  mediaUrl: string | null
  offlineId: string | null
  synced: boolean
  isDevelopmentMilestone: boolean
  studentId: string
  teacherId: string
  schoolId: string
  status: string
  recordedAt: string
  createdAt: string
  // Vem preenchido nas listagens; ausente em respostas de criação.
  competencies?: ObservedCompetency[]
  // Nome de quem registrou — enviado na timeline do Responsável.
  teacherName?: string | null
}

export interface CreateRecordBatchInput {
  items: { studentId: string; offlineId?: string }[]
  description: string
  recordType: RecordType
  // Formato atual: competência + nível observado.
  bnccObservations?: BnccObservationInput[]
  // Legado — mantido só para lotes já enfileirados offline antes da mudança.
  bnccCompetencyIds?: string[]
  isDevelopmentMilestone?: boolean
  mediaUrl?: string
}

export interface ListParams {
  page?: number
  pageSize?: number
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listPedagogicalRecords(
  params: ListParams = {},
): Promise<{ data: PedagogicalRecord[]; meta: PaginationMeta }> {
  return apiRequestPaginated<PedagogicalRecord[]>(`/pedagogical-records${buildQuery(params)}`)
}

export interface CompetencySummary {
  competencyId: string
  code: string
  description: string
  experienceField: string
  occurrences: number
  latestLevel: DevelopmentLevel | null
}

// Um ponto no histórico de um Campo de Experiência — a base da trilha do
// mapa de crescimento.
export interface GrowthMapEntry {
  recordedAt: string
  level: DevelopmentLevel
  competencyCode: string
}

export interface GrowthMapField {
  experienceField: string
  // Nível mais alto já demonstrado no campo — não regride numa observação
  // pontual mais baixa (ver `timeline` para o histórico real e completo).
  currentLevel: DevelopmentLevel | null
  timeline: GrowthMapEntry[]
}

export interface GrowthMap {
  fields: GrowthMapField[]
  updatedAt: string | null
}

export interface StudentReport {
  studentId: string
  studentName: string
  records: PedagogicalRecord[]
  competencySummary: CompetencySummary[]
  growthMap: GrowthMap
  totalRecords: number
  milestoneCount: number
}

// Portfólio do aluno num período — alimenta o relatório imprimível.
export async function fetchStudentReport(
  studentId: string,
  period: { from?: string; to?: string } = {},
): Promise<StudentReport> {
  const search = new URLSearchParams()
  if (period.from) search.set('from', period.from)
  if (period.to) search.set('to', period.to)
  const query = search.toString()
  return apiRequest<StudentReport>(
    `/pedagogical-records/student/${studentId}/report${query ? `?${query}` : ''}`,
  )
}

export interface RecordWithBnccIds extends PedagogicalRecord {
  bnccCompetencyIds: string[]
}

export async function fetchPedagogicalRecord(id: string): Promise<RecordWithBnccIds> {
  return apiRequest<RecordWithBnccIds>(`/pedagogical-records/${id}`)
}

// Só descrição e marco são editáveis — tipo e vínculos BNCC ficam fixos
// desde a criação (o backend nem aceita esses campos no PATCH).
export interface UpdateRecordInput {
  description?: string
  isDevelopmentMilestone?: boolean
}

export async function updatePedagogicalRecord(
  id: string,
  input: UpdateRecordInput,
): Promise<PedagogicalRecord> {
  return apiRequest<PedagogicalRecord>(`/pedagogical-records/${id}`, {
    method: 'PATCH',
    body: input,
  })
}

export interface AggregatedGrowthMapField {
  experienceField: string
  exploring: number
  developing: number
  consolidated: number
  // Aluno sem nenhuma observação avaliativa neste Campo de Experiência
  // ainda — diferente de "exploring", que já é um nível observado.
  notObserved: number
}

export interface AggregatedGrowthMap {
  totalStudents: number
  fields: AggregatedGrowthMapField[]
}

// Mapa de crescimento da turma inteira — quantos alunos estão em cada
// nível por Campo de Experiência, em vez de abrir aluno por aluno.
export async function fetchClassroomGrowthMap(classroomId: string): Promise<AggregatedGrowthMap> {
  return apiRequest<AggregatedGrowthMap>(`/pedagogical-records/classroom/${classroomId}/growth-map`)
}

export interface RecordHistoryEntry {
  id: string
  action: string
  changeSummary: string | null
  authorName: string | null
  createdAt: string
}

export async function fetchRecordHistory(recordId: string): Promise<RecordHistoryEntry[]> {
  return apiRequest<RecordHistoryEntry[]>(`/pedagogical-records/${recordId}/history`)
}

export async function createRecordBatch(
  input: CreateRecordBatchInput,
): Promise<PedagogicalRecord[]> {
  // Envia os dois formatos. Um backend que ainda não conhece
  // `bnccObservations` o descarta (ValidationPipe com whitelist) e usa
  // `bnccCompetencyIds`; o atual prioriza o formato com nível. Sem isso, um
  // frontend novo contra um backend antigo falha como "registro avaliativo
  // sem competência", porque o campo some silenciosamente no caminho.
  const body: CreateRecordBatchInput = { ...input }
  if (input.bnccObservations?.length && !input.bnccCompetencyIds?.length) {
    body.bnccCompetencyIds = input.bnccObservations.map(
      (observation) => observation.competencyId,
    )
  }

  return apiRequest<PedagogicalRecord[]>('/pedagogical-records/batch', {
    method: 'POST',
    body,
  })
}
