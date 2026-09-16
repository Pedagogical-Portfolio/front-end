import { createOfflineQueue, type QueuedWrite } from './offlineQueue'
import type { CreateDailyLogBatchInput } from './dailyLogsService'

export type QueuedDailyLogBatch = QueuedWrite<CreateDailyLogBatchInput>

const queue = createOfflineQueue<CreateDailyLogBatchInput>('pp.daily-log-queue')

export const listQueuedDailyLogBatches = queue.list
export const enqueueDailyLogBatch = queue.enqueue
export const removeQueuedDailyLogBatch = queue.remove
