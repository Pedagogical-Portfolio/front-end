import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

// Texto corrido para em 2 colunas: 3 ficam estreitas demais para ler.
export type CardGridColumns = 2 | 3

const COLUMN_CLASSES: Record<CardGridColumns, string> = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-2 xl:grid-cols-3',
}

export interface CardGridProps {
  columns?: CardGridColumns
  className?: string
  children: ReactNode
}

export function CardGrid({ columns = 2, className, children }: CardGridProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-3', COLUMN_CLASSES[columns], className)}>
      {children}
    </div>
  )
}
