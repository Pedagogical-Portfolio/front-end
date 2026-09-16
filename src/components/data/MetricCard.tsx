import type { ReactNode } from 'react'
import { Card, EmptyState } from '@/components/ui'
import { Skeleton } from '@/components/ui/Skeleton'

export interface MetricCardProps {
  title: string
  subtitle?: string
  isLoading: boolean
  isError: boolean
  errorMessage?: string
  isEmpty?: boolean
  emptyMessage?: string
  icon?: ReactNode
  headerExtra?: ReactNode
  children: ReactNode
}

// Card de métrica do dashboard: cada um carrega e falha de forma
// independente (skeleton próprio, não uma tela inteira de "carregando") —
// regra explícita do Bloco 3, porque um filtro pesado não deve travar os
// outros 4 cards enquanto um só ainda responde.
export function MetricCard({
  title,
  subtitle,
  isLoading,
  isError,
  errorMessage,
  isEmpty = false,
  emptyMessage = 'Sem dados para o filtro selecionado.',
  icon,
  headerExtra,
  children,
}: MetricCardProps) {
  return (
    <Card className="flex flex-col gap-3 transition-colors hover:border-chalkboard-light">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-slate-dark">{title}</h2>
          {subtitle && <p className="text-xs text-slate-muted">{subtitle}</p>}
        </div>
        {headerExtra}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-40 w-full" />
        </div>
      ) : isError ? (
        <EmptyState icon={icon} title="Não foi possível carregar" description={errorMessage} />
      ) : isEmpty ? (
        <EmptyState icon={icon} title="Sem dados" description={emptyMessage} />
      ) : (
        children
      )}
    </Card>
  )
}
