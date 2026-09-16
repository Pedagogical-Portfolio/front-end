import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type GuardianLinkStatus = 'active' | 'inactive'

export interface GuardianLink {
  id: string
  studentId: string
  guardianId: string
  schoolId: string
  permissionLevel: string
  status: GuardianLinkStatus
  createdAt: string
  // Resolvidos pelo backend na listagem. Nulos quando a conta referenciada
  // foi removida — a lista continua exibindo o vínculo em vez de sumir.
  guardianName: string | null
  guardianEmail: string | null
  studentName: string | null
}

export interface CreateGuardianLinkInput {
  studentId: string
  guardianEmail: string
}

export interface GuardianInvite {
  id: string
  studentId: string | null
  token: string
  expiresAt: string
  status: string
}

export interface ListParams {
  page?: number
  pageSize?: number
  search?: string
  status?: string
  studentId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.search) search.set('search', params.search)
  if (params.status) search.set('status', params.status)
  if (params.studentId) search.set('studentId', params.studentId)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listGuardianLinks(
  params: ListParams = {},
): Promise<{ data: GuardianLink[]; meta: PaginationMeta }> {
  return apiRequestPaginated<GuardianLink[]>(`/guardian-links${buildQuery(params)}`)
}

export async function createGuardianLink(input: CreateGuardianLinkInput): Promise<GuardianLink> {
  return apiRequest<GuardianLink>('/guardian-links', { method: 'POST', body: input })
}

export async function toggleGuardianLinkStatus(
  id: string,
  status: GuardianLinkStatus,
): Promise<GuardianLink> {
  return apiRequest<GuardianLink>(`/guardian-links/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function createGuardianInvite(studentId: string): Promise<GuardianInvite> {
  return apiRequest<GuardianInvite>('/guardian-invites', {
    method: 'POST',
    body: { studentId },
  })
}
