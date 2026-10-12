import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { HiXMark } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  icon?: ReactNode
  tone?: 'chalkboard' | 'red'
  children: ReactNode
  footer?: ReactNode
  className?: string
}

export function Modal({
  isOpen,
  onClose,
  title,
  icon,
  tone = 'chalkboard',
  children,
  footer,
  className,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    // Trava a rolagem do fundo: no celular o gesto rolaria a página em vez do modal.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen, onClose])

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-slate-dark/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={cn(
              'relative z-10 flex max-h-modal w-full max-w-lg flex-col rounded-t-xl border-soft border-chalk-dust bg-white shadow-soft sm:rounded-xl',
              className,
            )}
          >
            <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-5 pb-4 sm:px-6 sm:pt-6">
              {title && (
                <h2 className="flex items-center gap-2.5 text-base font-medium text-slate-dark">
                  {icon && (
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg',
                        tone === 'red' ? 'bg-crayon-red-bg text-crayon-red' : 'bg-chalkboard-bg text-chalkboard',
                      )}
                    >
                      {icon}
                    </span>
                  )}
                  {title}
                </h2>
              )}
              <motion.button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.15 }}
                className="-mt-1 cursor-pointer rounded-md p-1 text-slate-soft transition-colors hover:bg-chalk-dust hover:text-slate-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                <HiXMark className="h-5 w-5" />
              </motion.button>
            </div>

            {/* pb-2 proposital: o hover com escala excede a borda e faria a barra de rolagem aparecer. */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2 sm:px-6">{children}</div>

            {footer ? (
              <div className="pb-safe shrink-0 border-t border-chalk-dust px-4 pt-4 sm:px-6">
                {footer}
              </div>
            ) : (
              <div className="pb-safe shrink-0" />
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
