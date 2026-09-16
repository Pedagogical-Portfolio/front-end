import { apiRequest } from './apiClient'

export interface MaintenanceStatus {
  id: string
  maintenanceModeActive: boolean
  maintenanceMessage: string | null
  createdAt: string
  updatedAt: string
}

export async function getMaintenanceStatus(): Promise<MaintenanceStatus> {
  return apiRequest<MaintenanceStatus>('/system-settings/maintenance')
}

export async function toggleMaintenance(
  active: boolean,
  message?: string,
): Promise<MaintenanceStatus> {
  return apiRequest<MaintenanceStatus>('/system-settings/maintenance', {
    method: 'PATCH',
    body: { active, message },
  })
}
