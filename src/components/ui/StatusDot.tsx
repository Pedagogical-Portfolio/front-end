import { cn } from '@/utils/cn'

export interface StatusDotProps {
  active: boolean
  activeLabel: string
  inactiveLabel: string
  className?: string
}

// Bolinha + texto para status ativo/inativo — mesmo padrão repetido em
// várias telas de listagem do Coordenador. Vermelho para o estado
// inativo (convenção de cor do sistema: vermelho = negativo/inativo,
// verde = positivo/ativo).
export function StatusDot({ active, activeLabel, inactiveLabel, className }: StatusDotProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'h-2.5 w-2.5 shrink-0 rounded-full',
          active ? 'bg-chalkboard' : 'bg-crayon-red',
        )}
      />
      {active ? activeLabel : inactiveLabel}
    </span>
  )
}
