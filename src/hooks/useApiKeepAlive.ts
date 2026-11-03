import { useEffect } from 'react'
import { wakeApi } from '@/services/apiClient'

// Abaixo dos 15 minutos sem acesso em que a hospedagem gratuita desliga a API.
const KEEP_ALIVE_INTERVAL_MS = 10 * 60 * 1000
// Aba esquecida aberta não pode gastar as horas gratuitas do mês: sem uso, para de chamar.
const ACTIVITY_WINDOW_MS = 30 * 60 * 1000

// Religa a API assim que o app abre ou volta ao primeiro plano, antes do primeiro clique.
export function useApiKeepAlive(): void {
  useEffect(() => {
    let lastActivityAt = Date.now()
    const registerActivity = () => {
      lastActivityAt = Date.now()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return
      registerActivity()
      void wakeApi()
    }

    void wakeApi()
    const interval = setInterval(() => {
      const isInUse = Date.now() - lastActivityAt < ACTIVITY_WINDOW_MS
      if (document.visibilityState === 'visible' && isInUse) void wakeApi()
    }, KEEP_ALIVE_INTERVAL_MS)

    window.addEventListener('pointerdown', registerActivity, { passive: true })
    window.addEventListener('keydown', registerActivity, { passive: true })
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearInterval(interval)
      window.removeEventListener('pointerdown', registerActivity)
      window.removeEventListener('keydown', registerActivity)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])
}
