import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useOnlineStatus } from './useOnlineStatus'
import { useToast } from './useToast'
import { ApiError } from '@/services/apiClient'
import type { QueuedWrite } from '@/services/offlineQueue'

export interface UseOfflineBatchSyncOptions<TPayload> {
  queryKey: unknown[]
  listQueued: () => Promise<QueuedWrite<TPayload>[]>
  removeQueued: (id: string) => Promise<void>
  submit: (payload: TPayload) => Promise<unknown>
  countItems: (payload: TPayload) => number
  invalidateKeys: unknown[][]
  successMessage: (count: number) => string
}

export function useOfflineBatchSync<TPayload>(
  options: UseOfflineBatchSyncOptions<TPayload>,
): { pendingCount: number } {
  const isOnline = useOnlineStatus()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const syncing = useRef(false)

  const { data: queued = [] } = useQuery({
    queryKey: options.queryKey,
    queryFn: options.listQueued,
  })

  useEffect(() => {
    if (!isOnline || syncing.current || queued.length === 0) return
    syncing.current = true

    void (async () => {
      let syncedCount = 0
      for (const entry of queued) {
        try {
          await options.submit(entry.payload)
          await options.removeQueued(entry.id)
          syncedCount += options.countItems(entry.payload)
        } catch (error) {
          if (error instanceof ApiError) {
            // Erro de aplicação: remove, senão a fila reenviaria para sempre um lote que o servidor recusa.
            await options.removeQueued(entry.id)
          } else {
            break // provável falta de rede — tenta de novo no próximo online
          }
        }
      }
      await queryClient.invalidateQueries({ queryKey: options.queryKey })
      for (const key of options.invalidateKeys) {
        await queryClient.invalidateQueries({ queryKey: key })
      }
      if (syncedCount > 0) {
        showToast({ message: options.successMessage(syncedCount), variant: 'success' })
      }
      syncing.current = false
    })()
    // `options` é um objeto literal novo a cada render (cada hook
    // específico o recria) — sua identidade não é o gatilho do efeito, só
    // `isOnline`/`queued` importam aqui.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, queued])

  return { pendingCount: queued.length }
}
