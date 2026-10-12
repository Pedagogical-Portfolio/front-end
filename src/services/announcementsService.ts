import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export interface ConfirmationProgress {
  confirmedCount: number
  totalCount: number
}

export interface Announcement {
  id: string
  title: string
  body: string
  authorId: string
  requiresConfirmation: boolean
  classroomId: string | null
  schoolId: string
  status: string
  createdAt: string
  // null quando o comunicado não exige confirmação.
  confirmationProgress: ConfirmationProgress | null
}

export interface CreateAnnouncementInput {
  title: string
  body: string
  requiresConfirmation?: boolean
  classroomId?: string
}

export interface ReceiptGuardian {
  guardianId: string
  name: string | null
  email: string | null
}

export interface ReadReceiptPanel {
  confirmedGuardianIds: string[]
  pendingGuardianIds: string[]
  confirmed: ReceiptGuardian[]
  pending: ReceiptGuardian[]
}

export async function fetchAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}`)
}

export interface ListParams {
  page?: number
  pageSize?: number
  search?: string
  status?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.search) search.set('search', params.search)
  if (params.status) search.set('status', params.status)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listAnnouncements(
  params: ListParams = {},
): Promise<{ data: Announcement[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Announcement[]>(`/announcements${buildQuery(params)}`)
}

export async function createAnnouncement(input: CreateAnnouncementInput): Promise<Announcement> {
  return apiRequest<Announcement>('/announcements', { method: 'POST', body: input })
}

export interface AnnouncementAudiencePreview {
  guardianCount: number
}

export async function previewAnnouncementAudience(
  classroomId?: string,
): Promise<AnnouncementAudiencePreview> {
  const query = classroomId ? `?classroomId=${classroomId}` : ''
  return apiRequest<AnnouncementAudiencePreview>(`/announcements/preview-audience${query}`)
}

export async function getReadReceiptPanel(announcementId: string): Promise<ReadReceiptPanel> {
  return apiRequest<ReadReceiptPanel>(`/announcements/${announcementId}/read-receipts`)
}

// Definitivo: o comunicado some para professores e responsáveis; para corrigir, publica-se outro.
export async function withdrawAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}/withdraw`, { method: 'PATCH' })
}
