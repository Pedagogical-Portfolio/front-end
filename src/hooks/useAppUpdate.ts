import { useRegisterSW } from 'virtual:pwa-register/react'

const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000

export interface AppUpdate {
  updateAvailable: boolean
  applyUpdate: () => void
}

// Sem isso a aba aberta só descobre a versão nova ao recarregar, e o primeiro F5 ainda serve a anterior do cache.
export function useAppUpdate(): AppUpdate {
  const {
    needRefresh: [updateAvailable],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      const checkForUpdate = () => {
        if (navigator.onLine) void registration.update()
      }
      window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate()
      })
    },
  })

  return {
    updateAvailable,
    applyUpdate: () => void updateServiceWorker(true),
  }
}
