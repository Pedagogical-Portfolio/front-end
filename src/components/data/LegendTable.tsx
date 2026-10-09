import type { ReactNode } from 'react'
import { Card } from '@/components/ui'
import { cn } from '@/utils/cn'

export interface LegendTableItem {
  key: string
  swatch: ReactNode
  label: string
}

// Quadradinho de identificação de um item da legenda (cor, símbolo ou ícone).
export function LegendSwatch({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded border-soft text-xs leading-none',
        className,
      )}
    >
      {children}
    </span>
  )
}

// Legenda como uma tabela compacta: título centralizado em cima e os itens
// lado a lado, cada um numa "célula" com linha separadora. As células crescem
// pra preencher a linha e quebram pra próxima quando falta largura (mobile) —
// o -mr-px/-mb-px esconde, sob o overflow-hidden do card, a borda direita da
// última célula de cada linha e a borda de baixo da última linha, então a
// grade fica fechada sem linha sobrando na borda.
export function LegendTable({
  title = 'Legenda',
  ariaLabel,
  items,
  className,
}: {
  title?: string
  ariaLabel: string
  items: LegendTableItem[]
  className?: string
}) {
  return (
    <Card padding="none" role="region" aria-label={ariaLabel} className={cn('overflow-hidden', className)}>
      <p className="border-b border-chalk-dust bg-chalk px-3 py-1.5 text-center text-xs font-medium text-slate-mid">
        {title}
      </p>
      <ul className="-mr-px -mb-px flex flex-wrap">
        {items.map((item) => (
          <li
            key={item.key}
            className="flex grow items-center justify-center gap-2 border-r border-b border-chalk-dust px-3 py-2 text-xs whitespace-nowrap text-slate-dark"
          >
            {item.swatch}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
