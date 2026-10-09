import { apiRequest } from './apiClient'
import type { Teacher } from './teachersService'
import type { Pedagogue } from './pedagoguesService'

export type StaffRole = 'teacher' | 'pedagogue'

export type StaffMember = (Teacher | Pedagogue) & { role: StaffRole }

export interface UpdateStaffInput {
  name?: string
  email?: string
  phone?: string
}

export async function updateStaff(
  id: string,
  input: UpdateStaffInput,
): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/staff/${id}`, { method: 'PATCH', body: input })
}

export async function updateStaffRole(id: string, role: StaffRole): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/staff/${id}/role`, { method: 'PATCH', body: { role } })
}
