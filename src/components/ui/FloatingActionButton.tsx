import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onAnimationStart' | 'onAnimationEnd' | 'onDrag' | 'onDragStart' | 'onDragEnd'
>

export interface FloatingActionButtonProps extends NativeButtonProps {
  icon: ReactNode
  label: string
}

// FAB amarelo (lápis) — ação primária flutuante, mobile only (seção 5.2 do
// documento). Posicionado acima da bottom navigation por padrão; pode ser
// reposicionado via className.
export const FloatingActionButton = forwardRef<HTMLButtonElement, FloatingActionButtonProps>(
  ({ icon, label, className, ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        type="button"
        aria-label={label}
        whileTap={{ scale: 0.92 }}
        whileHover={{ scale: 1.04 }}
        transition={{ duration: 0.15 }}
        className={cn(
          // Sem safe-bottom aqui: num botão de altura fixa o padding
          // desloca o ícone. O afastamento vem do próprio `bottom`.
          'fixed right-4 bottom-20 z-40 flex h-12 w-12 items-center justify-center',
          'rounded-full bg-pencil text-2xl text-slate-dark shadow-soft',
          'hover:bg-pencil-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pencil-deep',
          className,
        )}
        {...props}
      >
        {icon}
      </motion.button>
    )
  },
)

FloatingActionButton.displayName = 'FloatingActionButton'
