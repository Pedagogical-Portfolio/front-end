import { type HTMLAttributes, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

type NativeDivProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  'onAnimationStart' | 'onAnimationEnd' | 'onDrag' | 'onDragStart' | 'onDragEnd'
>

export type CardPadding = 'default' | 'none'

export interface CardProps extends NativeDivProps {
  children: ReactNode
  // 'none' para quem já gerencia o próprio espaçamento interno (ex.:
  // DataTable, cujas células têm padding próprio) — sem isso, cada tela
  // que precisava disso reimplementava o card na mão só pra tirar o p-4.
  padding?: CardPadding
}

// Card é flat: fundo branco sobre a página de giz, delimitado por borda suave
// (nunca sombra, seção 8 do documento). A única animação é a entrada sutil.
export function Card({ className, children, padding = 'default', ...props }: CardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn(
        'rounded-xl border-soft border-chalk-dust bg-white',
        padding === 'default' && 'p-4',
        className,
      )}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function CardHeader({ className, children, ...props }: CardProps) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)} {...props}>
      {children}
    </div>
  )
}

export type CardTitleTone = 'chalkboard' | 'pencil' | 'wood' | 'blue'

const TONE_CLASSES: Record<CardTitleTone, string> = {
  chalkboard: 'bg-chalkboard-bg text-chalkboard',
  pencil: 'bg-pencil-soft text-pencil-deep',
  wood: 'bg-wood-warm text-wood',
  blue: 'bg-crayon-blue-bg text-crayon-blue',
}

export interface CardTitleProps extends Omit<CardProps, 'children'> {
  children: ReactNode
  icon?: ReactNode
  tone?: CardTitleTone
}

export function CardTitle({ className, children, icon, tone = 'chalkboard', ...props }: CardTitleProps) {
  return (
    <h3
      className={cn('flex items-center gap-2.5 text-base font-medium text-slate-dark', className)}
      {...props}
    >
      {icon && (
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg',
            TONE_CLASSES[tone],
          )}
        >
          {icon}
        </span>
      )}
      {children}
    </h3>
  )
}
