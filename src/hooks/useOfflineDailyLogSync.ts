import { useOfflineBatchSync } from './useOfflineBatchSync'
import { createDailyLogBatch } from '@/services/dailyLogsService'
import {
  listQueuedDailyLogBatches,
  removeQueuedDailyLogBatch,
} from '@/services/offlineDailyLogQueue'

export const DAILY_LOG_OFFLINE_QUEUE_KEY = ['offline-daily-log-queue']

// Sincroniza a fila do Relatório Diário criado offline — mesmo mecanismo do
// registro pedagógico (useOfflineRecordSync), reaproveitado via
// useOfflineBatchSync.
export function useOfflineDailyLogSync(): { pendingCount: number } {
  return useOfflineBatchSync({
    queryKey: DAILY_LOG_OFFLINE_QUEUE_KEY,
    listQueued: listQueuedDailyLogBatches,
    removeQueued: removeQueuedDailyLogBatch,
    submit: createDailyLogBatch,
    countItems: (payload) => payload.items.length,
    invalidateKeys: [['daily-logs']],
    successMessage: (count) => `${count} lançamento(s) do diário sincronizado(s).`,
  })
}
