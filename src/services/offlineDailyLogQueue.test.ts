import { describe, it, expect, vi, beforeEach } from 'vitest'
import { get, set } from 'idb-keyval'
import {
  listQueuedDailyLogBatches,
  enqueueDailyLogBatch,
  removeQueuedDailyLogBatch,
  type QueuedDailyLogBatch,
} from './offlineDailyLogQueue'
import type { CreateDailyLogBatchInput } from './dailyLogsService'

vi.mock('idb-keyval', () => ({ get: vi.fn(), set: vi.fn() }))

const payload: CreateDailyLogBatchInput = {
  classroomId: 'classroom-1',
  category: 'mood',
  occurredAt: '2026-06-15T10:00:00.000Z',
  mood: 'content',
  items: [{ studentId: 's-1', offlineId: 'off-1' }],
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('offlineDailyLogQueue', () => {
  it('returns an empty list when nothing is stored', async () => {
    vi.mocked(get).mockResolvedValue(undefined)
    expect(await listQueuedDailyLogBatches()).toEqual([])
  })

  it('appends an entry with an id and timestamp on enqueue', async () => {
    vi.mocked(get).mockResolvedValue([])
    const entry = await enqueueDailyLogBatch(payload)

    expect(entry.id).toBeTruthy()
    expect(entry.payload).toEqual(payload)
    expect(vi.mocked(set)).toHaveBeenCalledWith('pp.daily-log-queue', [entry])
  })

  it('removes an entry by id', async () => {
    const existing: QueuedDailyLogBatch[] = [
      { id: 'a', payload, createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'b', payload, createdAt: '2026-01-01T00:00:00.000Z' },
    ]
    vi.mocked(get).mockResolvedValue(existing)

    await removeQueuedDailyLogBatch('a')

    expect(vi.mocked(set)).toHaveBeenCalledWith('pp.daily-log-queue', [existing[1]])
  })
})
