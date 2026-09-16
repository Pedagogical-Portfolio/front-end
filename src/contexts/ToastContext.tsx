import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'motion/react'
import { ToastItem } from '@/components/ui/Toast'
import { FeedbackModal } from '@/components/ui/FeedbackModal'
import { ToastContext, type ToastOptions } from './toast-context'

interface ToastEntry {
  id: string
  message: string
  variant: 'warning' | 'info'
}

interface FeedbackEntry {
  id: string
  message: string
  variant: 'success' | 'error'
}

const DEFAULT_DURATION = 4000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const [feedbackQueue, setFeedbackQueue] = useState<FeedbackEntry[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const dismissFeedback = useCallback(() => {
    setFeedbackQueue((current) => current.slice(1))
  }, [])

  // sucesso/erro (ação que criou/editou/excluiu algo, ou falhou) sempre
  // vira o modal centralizado — exige clique pra fechar, nunca some
  // sozinho, decisão explícita do usuário (mesmo motivo que fez o toast de
  // canto ser abandonado pra esses dois casos: podia passar despercebido).
  // info/warning continuam como toast de canto — avisos ambientais, não
  // resultado direto do último clique da pessoa (ex.: fila offline
  // terminou de sincronizar sozinha ao reconectar).
  const showToast = useCallback(
    ({ message, variant = 'info', duration = DEFAULT_DURATION }: ToastOptions) => {
      if (variant === 'success' || variant === 'error') {
        const id = crypto.randomUUID()
        setFeedbackQueue((current) => [...current, { id, message, variant }])
        return
      }

      const id = crypto.randomUUID()
      setToasts((current) => [...current, { id, message, variant }])
      window.setTimeout(() => dismissToast(id), duration)
    },
    [dismissToast],
  )

  const value = useMemo(() => ({ showToast }), [showToast])
  const currentFeedback = feedbackQueue[0] ?? null

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        // No mobile os toasts sobem acima da bottom navigation; no desktop
        // voltam ao canto inferior.
        <div className="bottom-nav-offset fixed right-4 left-4 z-toast flex flex-col gap-2 sm:right-4 sm:bottom-4 sm:left-auto">
          <AnimatePresence>
            {toasts.map((toast) => (
              <ToastItem
                key={toast.id}
                message={toast.message}
                variant={toast.variant}
                onDismiss={() => dismissToast(toast.id)}
              />
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
      <FeedbackModal
        isOpen={currentFeedback !== null}
        variant={currentFeedback?.variant ?? 'success'}
        message={currentFeedback?.message ?? ''}
        onClose={dismissFeedback}
      />
    </ToastContext.Provider>
  )
}
