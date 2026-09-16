import { motion } from 'motion/react'
import { HiCheckCircle, HiExclamationCircle, HiInformationCircle, HiXMark } from 'react-icons/hi2'
import { cn } from '@/utils/cn'
import type { ToastVariant } from '@/contexts/toast-context'

const VARIANT_STYLES: Record<ToastVariant, { icon: typeof HiCheckCircle; classes: string }> = {
  success: { icon: HiCheckCircle, classes: 'bg-chalkboard-bg text-chalkboard' },
  error: { icon: HiExclamationCircle, classes: 'bg-crayon-red-bg text-crayon-red' },
  warning: { icon: HiExclamationCircle, classes: 'bg-pencil-soft text-pencil-deep' },
  info: { icon: HiInformationCircle, classes: 'bg-crayon-blue-bg text-crayon-blue' },
}

export interface ToastItemProps {
  message: string
  variant: ToastVariant
  onDismiss: () => void
}

export function ToastItem({ message, variant, onDismiss }: ToastItemProps) {
  const { icon: Icon, classes } = VARIANT_STYLES[variant]

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 32, scale: 0.95 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      role="status"
      className={cn(
        'flex w-full items-start gap-2.5 rounded-lg border-soft border-chalk-dust bg-white p-3.5 shadow-soft sm:w-80',
      )}
    >
      <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', classes)}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="flex-1 text-sm text-slate-mid">{message}</p>
      <motion.button
        type="button"
        onClick={onDismiss}
        aria-label="Descartar notificação"
        whileHover={{ scale: 1.1, rotate: 90 }}
        whileTap={{ scale: 0.9 }}
        transition={{ duration: 0.15 }}
        className="text-slate-muted transition-colors hover:text-slate-dark"
      >
        <HiXMark className="h-4 w-4" />
      </motion.button>
    </motion.div>
  )
}
