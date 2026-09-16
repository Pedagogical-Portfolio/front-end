// Sinal fora do React — apiClient.ts é um módulo comum (não componente/
// hook) e é o único ponto por onde TODA chamada à API passa, inclusive as
// que não usam React Query (ex.: AuthContext.fetchCurrentUser() no efeito
// de hidratação). Um trigger reativo só via contexto/estado do React não
// alcançaria essas chamadas diretas — daqui, qualquer componente escuta
// via useSyncExternalStore (App.tsx é quem escuta e troca a tela inteira).
export interface MaintenanceSnapshot {
  active: boolean
  message: string | null
}

const INACTIVE_SNAPSHOT: MaintenanceSnapshot = { active: false, message: null }

// useSyncExternalStore exige que getSnapshot() devolva a MESMA referência
// enquanto nada mudou (senão o React acha que mudou a cada render e entra
// em loop) — por isso troca a referência inteira aqui, nunca muta os
// campos de um objeto compartilhado.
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
