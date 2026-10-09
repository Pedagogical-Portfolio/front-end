import { useOfflineBatchSync } from './useOfflineBatchSync'
import { createRecordBatch } from '@/services/pedagogicalRecordsService'
import {
  listQueuedRecordBatches,
  removeQueuedRecordBatch,
} from '@/services/offlineRecordQueue'

export const OFFLINE_QUEUE_KEY = ['offline-record-queue']

// O backend deduplica por offlineId, então reenviar é seguro.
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
