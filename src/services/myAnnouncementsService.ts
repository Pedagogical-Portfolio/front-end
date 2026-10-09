import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { Announcement } from './announcementsService'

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

export async function listMyAnnouncements(
  params: ListParams = {},
): Promise<{ data: Announcement[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Announcement[]>(`/my-announcements${buildQuery(params)}`)
}

export async function confirmReadReceipt(announcementId: string): Promise<void> {
  await apiRequest(`/my-announcements/${announcementId}/read-receipt`, { method: 'POST' })
}

export async function getPendingConfirmationCount(): Promise<number> {
  return apiRequest<number>('/my-announcements/pending-count')
}
