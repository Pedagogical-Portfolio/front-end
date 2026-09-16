import { apiRequest, apiDownload } from './apiClient'

// Legenda do documento oficial. Célula vazia (etapa ainda não avaliada) NÃO
// é um código — é a ausência de lançamento.
export type AssessmentSituation = 'C' | 'PC' | 'NC'

export const ASSESSMENT_SITUATIONS: AssessmentSituation[] = ['C', 'PC', 'NC']

export const ASSESSMENT_SITUATION_LABELS: Record<AssessmentSituation, string> = {
  C: 'Consolidado',
  PC: 'Parcialmente Consolidado',
  NC: 'Não Consolidado',
}

export interface AssessmentAction {
  id: string
  experienceField: string
  text: string
  displayOrder: number
}

export interface ExperienceFieldBlock {
  experienceField: string
  actions: AssessmentAction[]
}

export interface AcademicTerm {
  id: string
  ordinal: number
  label: string
  startDate: string
  endDate: string
}

export interface ClassroomAssessmentMatrix {
  classroomId: string
  classroomName: string
  termId: string
  students: { id: string; name: string }[]
  fields: ExperienceFieldBlock[]
  // Indexado por "studentId:actionId".
  situations: Record<string, string>
}

export interface StudentOfficialReport {
  student: { id: string; name: string }
  classroomName: string | null
  teacherNames: string[]
  academicYear: number
  terms: AcademicTerm[]
  fields: ExperienceFieldBlock[]
  // Indexado por "actionId:termId".
  situations: Record<string, string>
  network: {
    brandLine: string | null
    headerLine1: string | null
    headerLine2: string | null
    headerLine3: string | null
    footerLine: string | null
    hasLogo: boolean
  }
  schoolName: string
}

// `academicYearId` é opcional: sem ele o backend usa o ciclo letivo
// vigente. O Professor não consegue descobrir esse id sozinho (a rota de
// ciclos é do Coordenador), então o padrão é deixar o servidor resolver.
export async function listAcademicTerms(academicYearId?: string): Promise<AcademicTerm[]> {
  const query = academicYearId ? `?academicYearId=${academicYearId}` : ''
  return apiRequest<AcademicTerm[]>(`/assessments/terms${query}`)
}

export async function fetchClassroomMatrix(
  classroomId: string,
  termId: string,
): Promise<ClassroomAssessmentMatrix> {
  return apiRequest<ClassroomAssessmentMatrix>(
    `/assessments/classrooms/${classroomId}/matrix?termId=${termId}`,
  )
}

export interface SaveAssessmentEntriesInput {
  termId: string
  entries: { studentId: string; actionId: string; situation: AssessmentSituation }[]
}

// O backend devolve as células gravadas (não um resumo) — é o que o
// AuditInterceptor precisa para registrar o id real de cada uma. O cliente
// só usa a contagem, então o tipo aqui pega só o campo que interessa.
export async function saveAssessmentEntries(
  classroomId: string,
  input: SaveAssessmentEntriesInput,
): Promise<{ id: string }[]> {
  return apiRequest<{ id: string }[]>(
    `/assessments/classrooms/${classroomId}/entries`,
    { method: 'POST', body: input },
  )
}

export async function fetchStudentOfficialReport(
  studentId: string,
  academicYearId?: string,
): Promise<StudentOfficialReport> {
  const query = academicYearId ? `?academicYearId=${academicYearId}` : ''
  return apiRequest<StudentOfficialReport>(
    `/assessments/students/${studentId}/official-report${query}`,
  )
}

// Logo institucional: a rota exige autenticação, então um `<img src>`
// direto falharia (não manda o header Authorization). Buscar como blob e
// usar object URL também evita CORS no html2canvas na hora de gerar o PDF.
export async function fetchNetworkLogoObjectUrl(): Promise<string> {
  const blob = await apiDownload('/education-network/logo')
  return URL.createObjectURL(blob)
}

// O gerador de PDF (jsPDF) precisa do logo como data URL em base64 — ele
// não busca uma URL sozinho, interpreta a string recebida como dado de
// imagem já decodificado. Um object URL (blob:...) não serve pra isso.
export async function fetchNetworkLogoDataUrl(): Promise<string> {
  const blob = await apiDownload('/education-network/logo')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
