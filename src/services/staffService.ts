import { apiRequest } from './apiClient'
import { toggleTeacherStatus, type Teacher } from './teachersService'
import { togglePedagogueStatus, type Pedagogue } from './pedagoguesService'
import { togglePrincipalStatus, type Principal } from './principalsService'

export type StaffRole = 'teacher' | 'pedagogue' | 'principal'

export type StaffMember = (Teacher | Pedagogue | Principal) & { role: StaffRole }

// Ordem e textos únicos para a lista, o filtro, a criação e o detalhe da conta.
export const STAFF_ROLE_OPTIONS: { value: StaffRole; label: string; description: string }[] = [
  {
    value: 'teacher',
    label: 'Professor',
    description: 'Faz a chamada, a avaliação e o conteúdo diário das turmas atribuídas a ele.',
  },
  {
    value: 'pedagogue',
    label: 'Pedagogo',
    description: 'Acompanha e revisa os relatórios de todas as turmas da escola.',
  },
  {
    value: 'principal',
    label: 'Diretor',
    description: 'Acompanha os relatórios e os indicadores da escola.',
  },
]

export const STAFF_ROLE_LABEL = Object.fromEntries(
  STAFF_ROLE_OPTIONS.map((option) => [option.value, option.label]),
) as Record<StaffRole, string>

export const STAFF_ROLE_DESCRIPTION = Object.fromEntries(
  STAFF_ROLE_OPTIONS.map((option) => [option.value, option.description]),
) as Record<StaffRole, string>

export interface UpdateAccountInput {
  name?: string
  email?: string
  phone?: string
}

export type UpdateStaffInput = UpdateAccountInput

export async function updateStaff(
  id: string,
  input: UpdateStaffInput,
): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/staff/${id}`, { method: 'PATCH', body: input })
}

export async function updateStaffRole(id: string, role: StaffRole): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/staff/${id}/role`, { method: 'PATCH', body: { role } })
}

export async function toggleStaffStatus(
  member: Pick<StaffMember, 'id' | 'role' | 'status'>,
): Promise<unknown> {
  const nextStatus = member.status === 'active' ? 'inactive' : 'active'
  if (member.role === 'pedagogue') return togglePedagogueStatus(member.id, nextStatus)
  if (member.role === 'principal') return togglePrincipalStatus(member.id, nextStatus)
  return toggleTeacherStatus(member.id, nextStatus)
}
