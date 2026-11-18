import {
  apiRequest,
  apiRequestPaginated,
  apiDownload,
  type ApiErrorDetail,
  type PaginationMeta,
} from './apiClient'
import { triggerBrowserDownload } from '@/utils/download'

export type StudentStatus = 'active' | 'inactive'

export interface Student {
  id: string
  name: string
  // Única na rede; nula em cadastros anteriores à adaptação para Secretaria.
  registrationNumber: string | null
  dateOfBirth: string
  // Telefone da família, já formatado. Opcional também no tipo: uma API anterior ao campo não o envia.
  contactPhone?: string | null
  schoolId: string
  imageConsentGiven: boolean
  imageConsentDate: string | null
  status: StudentStatus
  createdAt: string
}

export interface CreateStudentInput {
  name: string
  registrationNumber?: string
  dateOfBirth: string
  // null (ou vazio) apaga o número na edição.
  contactPhone?: string | null
  imageConsentGiven?: boolean
  classroomId?: string
}

// classroomId ausente não mexe na matrícula; null tira o aluno da turma atual.
export type UpdateStudentInput = Partial<Omit<CreateStudentInput, 'classroomId'>> & {
  classroomId?: string | null
}

export interface ListStudentsParams {
  page?: number
  pageSize?: number
  search?: string
  status?: StudentStatus
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export async function listStudents(
  params: ListStudentsParams = {},
): Promise<{ data: Student[]; meta: PaginationMeta }> {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.search) search.set('search', params.search)
  if (params.status) search.set('status', params.status)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return apiRequestPaginated<Student[]>(`/students${query ? `?${query}` : ''}`)
}

export async function fetchStudent(id: string): Promise<Student> {
  return apiRequest<Student>(`/students/${id}`)
}

export async function createStudent(input: CreateStudentInput): Promise<Student> {
  return apiRequest<Student>('/students', { method: 'POST', body: input })
}

export async function updateStudent(id: string, input: UpdateStudentInput): Promise<Student> {
  return apiRequest<Student>(`/students/${id}`, { method: 'PATCH', body: input })
}

export async function toggleStudentStatus(id: string, status: StudentStatus): Promise<Student> {
  return apiRequest<Student>(`/students/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export type ImportRowError = ApiErrorDetail

export interface ImportPreviewRow {
  name: string
  registrationNumber: string
  dateOfBirth?: string
  contactPhone?: string
}

export interface StudentImportPreview {
  totalRows: number
  validRows: ImportPreviewRow[]
  rowErrors: ImportRowError[]
}

export async function previewStudentImport(file: File): Promise<StudentImportPreview> {
  const formData = new FormData()
  formData.append('file', file)
  return apiRequest<StudentImportPreview>('/students/import/preview', {
    method: 'POST',
    body: formData as unknown as Record<string, unknown>,
  })
}

export interface ConfirmImportInput {
  students: ImportPreviewRow[]
  classroomId?: string
  newClassroom?: {
    name: string
    academicYearId: string
    dailyLogEnabled?: boolean
  }
}

export interface StudentImportConfirmResult {
  imported: number
  enrolled: number
  classroomId: string | null
}

export async function confirmStudentImport(
  input: ConfirmImportInput,
): Promise<StudentImportConfirmResult> {
  return apiRequest<StudentImportConfirmResult>('/students/import/confirm', {
    method: 'POST',
    body: input,
  })
}

export async function downloadStudentImportTemplate(): Promise<void> {
  const blob = await apiDownload('/students/import-template')
  triggerBrowserDownload(blob, 'modelo-importacao-alunos.xlsx')
}
