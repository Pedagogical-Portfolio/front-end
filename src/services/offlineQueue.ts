import { get, set } from 'idb-keyval'

export interface QueuedWrite<TPayload> {
  id: string
  payload: TPayload
  createdAt: string
}

export function createOfflineQueue<TPayload>(storageKey: string) {
  async function list(): Promise<QueuedWrite<TPayload>[]> {
    return (await get<QueuedWrite<TPayload>[]>(storageKey)) ?? []
  }

  async function enqueue(payload: TPayload): Promise<QueuedWrite<TPayload>> {
    const entry: QueuedWrite<TPayload> = {
      id: crypto.randomUUID(),
      payload,
      createdAt: new Date().toISOString(),
    }
    const queue = await list()
    await set(storageKey, [...queue, entry])
    return entry
  }

  async function remove(id: string): Promise<void> {
    const queue = await list()
    await set(
      storageKey,
      queue.filter((entry) => entry.id !== id),
    )
  }

  return { list, enqueue, remove }
}
