import { useSyncExternalStore } from 'react'
import {
  getMaintenanceModeSnapshot,
  subscribeMaintenanceMode,
  type MaintenanceSnapshot,
} from '@/services/maintenanceSignal'

export function useMaintenanceMode(): MaintenanceSnapshot {
  return useSyncExternalStore(subscribeMaintenanceMode, getMaintenanceModeSnapshot)
}
