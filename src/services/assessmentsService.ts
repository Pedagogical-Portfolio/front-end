import { apiRequest, apiDownload } from './apiClient'

// Célula vazia (etapa ainda não avaliada) é ausência de lançamento. 'NA' é diferente: o professor
// decidiu, com justificativa, não avaliar aquela ação.
export type AssessmentSituation = 'C' | 'PC' | 'NC' | 'NA'

export const ASSESSMENT_SITUATIONS: AssessmentSituation[] = ['C', 'PC', 'NC', 'NA']

export const NOT_ASSESSED_SITUATION: AssessmentSituation = 'NA'
export const ASSESSMENT_JUSTIFICATION_MAX_LENGTH = 500

export const ASSESSMENT_SITUATION_LABELS: Record<AssessmentSituation, string> = {
  C: 'Consolidado',
  PC: 'Parcialmente Consolidado',
  NC: 'Não Consolidado',
  NA: 'Não avaliado',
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
  // Mesma chave; só existe para a situação 'NA' (Não avaliado).
  justifications: Record<string, string>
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

// A linha extra da legenda só entra no relatório que tem "Não avaliado": os demais seguem o modelo oficial.
export function reportHasNotAssessed(report: Pick<StudentOfficialReport, 'situations'>): boolean {
  return Object.values(report.situations).includes(NOT_ASSESSED_SITUATION)
}

// Sem academicYearId o backend usa o ciclo vigente (o Professor não acessa a rota de ciclos).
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
  entries: {
    studentId: string
    actionId: string
    situation: AssessmentSituation
    // Obrigatória se, e somente se, a situação for 'NA'.
    justification?: string
  }[]
}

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

// A rota do logo exige autenticação: blob + object URL (também evita CORS no html2canvas).
export async function fetchNetworkLogoObjectUrl(): Promise<string> {
  const blob = await apiDownload('/education-network/logo')
  return URL.createObjectURL(blob)
}

// O jsPDF precisa de data URL em base64; object URL não serve.
export async function fetchNetworkLogoDataUrl(): Promise<string> {
  const blob = await apiDownload('/education-network/logo')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
