import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

// Quantas colunas a lista pode atingir no desktop. Cards de texto corrido
// (comunicado, registro pedagógico) param em 2 — três colunas de parágrafo
// ficam estreitas demais para ler. Cards de uma linha só (turma, aluno)
// chegam a 3.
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

// Lista de cards que vira grade conforme a tela cresce. Existe para que a
// largura ganha no desktop se converta em mais colunas em vez de esticar
// cada card — no mobile continua uma coluna, como antes.
export function CardGrid({ columns = 2, className, children }: CardGridProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-3', COLUMN_CLASSES[columns], className)}>
      {children}
    </div>
  )
}
