import { get, set } from 'idb-keyval'

export interface QueuedWrite<TPayload> {
  id: string
  payload: TPayload
  createdAt: string
}

// Fábrica genérica de fila offline (idb-keyval) — extraída do mecanismo que
// já existia só para o registro pedagógico, para o Relatório Diário (sala
// de berçário é exatamente o tipo de ambiente com conectividade instável)
// reaproveitar sem duplicar a lógica de leitura/escrita. Cada chamador tem
// sua própria chave de storage — não há necessidade de um discriminador de
// "tipo" dentro de uma fila compartilhada.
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
