import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export type EmptyStateTone = 'chalkboard' | 'pencil' | 'wood'

const TONE_CLASSES: Record<EmptyStateTone, string> = {
  chalkboard: 'bg-chalkboard-bg text-chalkboard',
  pencil: 'bg-pencil-soft text-pencil-deep',
  wood: 'bg-wood-warm text-wood',
}

export interface EmptyStateProps {
  icon?: ReactNode
  // Cor do círculo por trás do ícone — dá um toque "escolar" ao estado
  // vazio em vez de um ícone cinza flutuando sozinho (nunca SVG custom,
  // CLAUDE.md permite isso só pro logo: a variação vem da cor do chip, não
  // de um desenho novo).
  tone?: EmptyStateTone
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon,
  tone = 'chalkboard',
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-xl border border-dashed border-chalk-dust bg-chalk px-6 py-12 text-center',
        className,
      )}
    >
      {icon && (
        <div
          className={cn(
            'flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-3xl',
            TONE_CLASSES[tone],
          )}
        >
          {icon}
        </div>
      )}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-slate-dark">{title}</p>
        {description && <p className="text-sm text-slate-mid">{description}</p>}
      </div>
      {action}
    </div>
  )
}
