import { apiRequest } from './apiClient'

export interface ClassContent {
  id: string
  schoolId: string
  classroomId: string
  date: string
  text: string
  experienceFields: string[]
  highlightedStudentIds: string[]
  recordedById: string
  status: 'active' | 'inactive'
  createdAt: string
}

export interface CreateClassContentInput {
  classroomId: string
  date: string
  text: string
  experienceFields: string[]
  highlightedStudentIds?: string[]
}

export interface UpdateClassContentInput {
  text?: string
  experienceFields?: string[]
  highlightedStudentIds?: string[]
}

export async function createClassContent(
  input: CreateClassContentInput,
): Promise<ClassContent> {
  return apiRequest<ClassContent>('/class-contents', {
    method: 'POST',
    body: input,
  })
}

// Base tanto da visão "Por Dia" quanto "Por Campo" (seção 4) — as duas
// reagrupam esta MESMA lista na tela, nunca duas chamadas diferentes.
export async function listClassContents(
  classroomId: string,
  from: string,
  to: string,
): Promise<ClassContent[]> {
  return apiRequest<ClassContent[]>(
    `/class-contents?classroomId=${classroomId}&from=${from}&to=${to}`,
  )
}

export async function updateClassContent(
  id: string,
  input: UpdateClassContentInput,
): Promise<ClassContent> {
  return apiRequest<ClassContent>(`/class-contents/${id}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function removeClassContent(id: string): Promise<ClassContent> {
  return apiRequest<ClassContent>(`/class-contents/${id}`, {
    method: 'DELETE',
  })
}
