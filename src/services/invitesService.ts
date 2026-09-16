import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

// Só sobrevive pro convite de Responsável (que usa endpoints próprios,
// guardianInvitesService.ts) — a criação de convite de Professor (POST
// /invites) foi removida: Professor nasce direto pelo Coordenador (ver
// teachersService.ts, createTeacher). `invites` continua uma tabela
// compartilhada, então listar/revogar aqui ainda serve os convites de
// Responsável criados por lá.
export type StaffRole = 'teacher' | 'coordinator'

export interface Invite {
  id: string
  email: string | null
  role: StaffRole | 'guardian'
  studentId: string | null
  status: string
  expiresAt: string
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

export async function listInvites(
  params: ListParams = {},
): Promise<{ data: Invite[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Invite[]>(`/invites${buildQuery(params)}`)
}

export async function revokeInvite(id: string): Promise<Invite> {
  return apiRequest<Invite>(`/invites/${id}/revoke`, { method: 'PATCH' })
}
