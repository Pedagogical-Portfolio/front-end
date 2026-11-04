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

export interface StaffRoleAccess {
  can: string[]
  cannot: string
}

// O que cada perfil vê no sistema, conferido contra o menu e as permissões do backend de cada perfil.
export const STAFF_ROLE_ACCESS: Record<StaffRole, StaffRoleAccess> = {
  teacher: {
    can: [
      'Só as turmas atribuídas a ele, em Professores por turma',
      'Chamada, conteúdo diário e avaliação BNCC dessas turmas',
      'Envio dos relatórios de cada etapa (Meus relatórios)',
      'Calendário da escola e das turmas dele; cria datas importantes da própria turma',
      'Comunicados das turmas dele',
    ],
    cannot: 'Não vê alunos de outras turmas nem cadastra alunos, turmas ou contas.',
  },
  pedagogue: {
    can: [
      'Relatórios de todas as turmas: revisa, aprova ou devolve as entregas',
      'Calendário da escola, só para consulta',
    ],
    cannot:
      'Não faz chamada nem avaliação, não cadastra nada e não altera os prazos dos relatórios.',
  },
  principal: {
    can: [
      'Relatórios de todas as turmas: acompanha, aprova ou devolve as entregas',
      'Altera, encerra ou cancela as entregas de cada etapa',
      'Indicadores de entrega por turma e por professor, sem nome de aluno',
      'Calendário da escola; cria eventos como festas e reuniões',
    ],
    cannot:
      'Não faz chamada nem avaliação e não cadastra alunos, turmas ou contas. Feriados e recessos ficam com a coordenação.',
  },
}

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

// Para quem esqueceu a senha: gera uma temporária e obriga a troca no próximo acesso.
export async function resetStaffPassword(id: string): Promise<{ id: string; email: string; temporaryPassword: string }> {
  return apiRequest(`/staff/${id}/password-reset`, { method: 'PATCH' })
}
