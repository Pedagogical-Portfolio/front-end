import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

// `neutral` = encerrado/inativo; pendência é `highlight` e etiqueta sem status é `tag`.
export type BadgeVariant = 'neutral' | 'success' | 'highlight' | 'danger' | 'info' | 'tag'

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-chalk-dust text-slate-dark',
  success: 'bg-chalkboard-bg text-chalkboard',
  highlight: 'bg-pencil-soft text-pencil-deep',
  danger: 'bg-crayon-red-bg text-crayon-red',
  info: 'bg-crayon-blue-bg text-crayon-blue',
  // wood-bg, não wood-warm: com texto pequeno o wood-warm fica abaixo de 4,5:1.
  // A borda separa o badge de fundos claros parecidos (chalk), onde o wood-bg sumia.
  tag: 'border border-wood-light bg-wood-bg text-wood',
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  children: ReactNode
}

export function Badge({ variant = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
