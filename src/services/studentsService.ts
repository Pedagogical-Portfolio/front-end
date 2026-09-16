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
  // Matrícula do aluno na rede — única por secretaria. Nula em cadastros
  // anteriores à adaptação para Secretaria.
  registrationNumber: string | null
  dateOfBirth: string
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
  imageConsentGiven?: boolean
}

export type UpdateStudentInput = Partial<CreateStudentInput>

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

// Mesmo formato do contrato de erro do projeto (`details`).
export type ImportRowError = ApiErrorDetail

export interface ImportPreviewRow {
  name: string
  registrationNumber: string
}

export interface StudentImportPreview {
  totalRows: number
  validRows: ImportPreviewRow[]
  rowErrors: ImportRowError[]
}

// Lê e valida a planilha (colunas: Nome, Matrícula) sem gravar nada — a
// pessoa revisa o resultado antes de decidir se confirma a importação.
export async function previewStudentImport(file: File): Promise<StudentImportPreview> {
  const formData = new FormData()
  formData.append('file', file)
  // apiRequest já detecta FormData e deixa o navegador definir o
  // Content-Type com o boundary correto.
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

// Único ponto que de fato grava: a turma (se nova) + os alunos já
// revisados na pré-visualização, tudo de uma vez.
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
