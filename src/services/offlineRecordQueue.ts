import { createOfflineQueue, type QueuedWrite } from './offlineQueue'
import type { CreateRecordBatchInput } from './pedagogicalRecordsService'

export type QueuedRecordBatch = QueuedWrite<CreateRecordBatchInput>

const queue = createOfflineQueue<CreateRecordBatchInput>('pp.record-queue')

export const listQueuedRecordBatches = queue.list
// O offlineId de cada item já vem preenchido para o backend deduplicar.
export const enqueueRecordBatch = queue.enqueue
export const removeQueuedRecordBatch = queue.remove
