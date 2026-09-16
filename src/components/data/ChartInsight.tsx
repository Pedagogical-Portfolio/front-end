import type { ReactNode } from 'react'
import { HiOutlineLightBulb } from 'react-icons/hi2'

export interface ChartInsightProps {
  children: ReactNode
}

// Resumo de 1 linha em texto simples ao lado de cada gráfico — nem todo
// usuário lê gráfico de barra/rosca com facilidade; o mesmo dado, na forma
// de frase, fica acessível pra quem prefere (ou precisa) de texto direto.
export function ChartInsight({ children }: ChartInsightProps) {
  return (
    <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-mid">
      <HiOutlineLightBulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pencil-deep" />
      <span>{children}</span>
    </p>
  )
}
