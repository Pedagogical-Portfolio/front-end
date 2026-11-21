import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { UpdateAccountInput } from './staffService'
import type { UserRole } from './authService'

export interface SupportAccount {
  id: string
  name: string
  email: string
  phone: string | null
  status: string
  createdAt: string
}

export interface CreatedSupportAccount extends SupportAccount {
  // Mostrada uma única vez, nunca persistida.
  temporaryPassword: string
}

export interface CreateSupportAccountInput {
  name: string
  email: string
  phone: string
}

export interface ListSupportAccountsParams {
  page?: number
  pageSize?: number
  search?: string
  status?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildAccountsQuery(params: ListSupportAccountsParams): string {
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

export async function listSupportAccounts(
  params: ListSupportAccountsParams = {},
): Promise<{ data: SupportAccount[]; meta: PaginationMeta }> {
  return apiRequestPaginated<SupportAccount[]>(`/support/accounts${buildAccountsQuery(params)}`)
}

export async function createSupportAccount(
  input: CreateSupportAccountInput,
): Promise<CreatedSupportAccount> {
  return apiRequest<CreatedSupportAccount>('/support/accounts', { method: 'POST', body: input })
}

export async function updateSupportAccount(
  id: string,
  input: UpdateAccountInput,
): Promise<SupportAccount> {
  return apiRequest<SupportAccount>(`/support/accounts/${id}`, { method: 'PATCH', body: input })
}

export async function toggleSupportAccountStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<SupportAccount> {
  return apiRequest<SupportAccount>(`/support/accounts/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function resetSupportAccountPassword(
  id: string,
): Promise<{ id: string; email: string; temporaryPassword: string }> {
  return apiRequest(`/support/accounts/${id}/password-reset`, { method: 'PATCH' })
}

// Qualquer perfil, de qualquer escola: a visão geral de contas do Suporte.
export interface SupportUser {
  id: string
  name: string
  email: string
  phone: string | null
  role: UserRole
  status: string
  mustChangePassword: boolean
  schoolId: string | null
  schoolName: string | null
  createdAt: string
}

export interface ListSupportUsersParams extends ListSupportAccountsParams {
  role?: string
}

export async function listSupportUsers(
  params: ListSupportUsersParams = {},
): Promise<{ data: SupportUser[]; meta: PaginationMeta }> {
  const search = new URLSearchParams(buildAccountsQuery(params))
  if (params.role) search.set('role', params.role)
  const query = search.toString()
  return apiRequestPaginated<SupportUser[]>(`/support/users${query ? `?${query}` : ''}`)
}

export async function resetSupportUserPassword(
  id: string,
): Promise<{ id: string; email: string; temporaryPassword: string }> {
  return apiRequest(`/support/users/${id}/password-reset`, { method: 'PATCH' })
}

export interface AuditLog {
  id: string
  userId: string
  action: string
  affectedEntity: string
  entityId: string | null
  changeSummary: string | null
  requestId: string
  createdAt: string
}

export interface ErrorLog {
  id: string
  userId: string | null
  requestId: string
  message: string
  stackTrace: string | null
  origin: string
  severity: string
  status: 'open' | 'closed'
  createdAt: string
}

export interface AuditLogParams {
  page?: number
  pageSize?: number
  action?: string
  entity?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface ErrorLogParams {
  page?: number
  pageSize?: number
  severity?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listAuditLogs(
  params: AuditLogParams = {},
): Promise<{ data: AuditLog[]; meta: PaginationMeta }> {
  const query = toQuery({
    page: params.page,
    pageSize: params.pageSize,
    action: params.action,
    entity: params.entity,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  })
  return apiRequestPaginated<AuditLog[]>(`/support/audit-logs${query}`)
}

export async function listErrorLogs(
  params: ErrorLogParams = {},
): Promise<{ data: ErrorLog[]; meta: PaginationMeta }> {
  const query = toQuery({
    page: params.page,
    pageSize: params.pageSize,
    severity: params.severity,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  })
  return apiRequestPaginated<ErrorLog[]>(`/support/error-logs${query}`)
}

export async function toggleErrorLogStatus(
  id: string,
  status: 'open' | 'closed',
): Promise<ErrorLog> {
  return apiRequest<ErrorLog>(`/support/error-logs/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
