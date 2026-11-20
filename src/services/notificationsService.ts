import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type NotificationType =
  | 'report_cycle_created'
  | 'report_submission_submitted'
  | 'report_submission_approved'
  | 'report_submission_returned'
  | 'attendance_alert'

export interface Notification {
  id: string
  schoolId: string
  userId: string
  type: NotificationType
  title: string
  body: string
  entityType: string | null
  entityId: string | null
  readAt: string | null
  createdAt: string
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

export async function listMyNotifications(
  params: ListParams = {},
): Promise<{ data: Notification[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Notification[]>(`/notifications${buildQuery(params)}`)
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  return apiRequest<number>('/notifications/unread-count')
}

export async function markNotificationRead(id: string): Promise<Notification> {
  return apiRequest<Notification>(`/notifications/${id}/read`, { method: 'PATCH' })
}
