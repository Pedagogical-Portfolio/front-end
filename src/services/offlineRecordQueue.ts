import { createOfflineQueue, type QueuedWrite } from './offlineQueue'
import type { CreateRecordBatchInput } from './pedagogicalRecordsService'

export type QueuedRecordBatch = QueuedWrite<CreateRecordBatchInput>

const queue = createOfflineQueue<CreateRecordBatchInput>('pp.record-queue')

export const listQueuedRecordBatches = queue.list
// Enfileira um lote para envio posterior. O offlineId de cada item já deve
// vir preenchido (UUID do cliente) para o backend deduplicar no reenvio.
export const enqueueRecordBatch = queue.enqueue
export const removeQueuedRecordBatch = queue.remove
