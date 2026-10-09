// Fora do React: o apiClient é o único ponto de toda chamada, inclusive as diretas.
export interface MaintenanceSnapshot {
  active: boolean
  message: string | null
}

const INACTIVE_SNAPSHOT: MaintenanceSnapshot = { active: false, message: null }

// useSyncExternalStore exige a mesma referência enquanto nada muda: troca o objeto, nunca muta.
let snapshot: MaintenanceSnapshot = INACTIVE_SNAPSHOT
const listeners = new Set<() => void>()

export function triggerMaintenanceMode(message: string | null): void {
  snapshot = { active: true, message }
  listeners.forEach((listener) => listener())
}

export function subscribeMaintenanceMode(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getMaintenanceModeSnapshot(): MaintenanceSnapshot {
  return snapshot
}
