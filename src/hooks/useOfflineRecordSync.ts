import { useOfflineBatchSync } from './useOfflineBatchSync'
import { createRecordBatch } from '@/services/pedagogicalRecordsService'
import {
  listQueuedRecordBatches,
  removeQueuedRecordBatch,
} from '@/services/offlineRecordQueue'

export const OFFLINE_QUEUE_KEY = ['offline-record-queue']

// Sincroniza a fila de registros pedagógicos criados offline. Montado uma
// vez no shell autenticado: sempre que estiver online e houver itens na
// fila, reenvia cada lote (o backend deduplica por offlineId, então reenvio
// é seguro) e remove da fila ao concluir.
export function useOfflineRecordSync(): { pendingCount: number } {
  return useOfflineBatchSync({
    queryKey: OFFLINE_QUEUE_KEY,
    listQueued: listQueuedRecordBatches,
    removeQueued: removeQueuedRecordBatch,
    submit: createRecordBatch,
    countItems: (payload) => payload.items.length,
    invalidateKeys: [['pedagogical-records']],
    successMessage: (count) => `${count} registro(s) sincronizado(s).`,
  })
}
