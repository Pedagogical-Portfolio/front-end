export interface StatListItem {
  label: string
  value: number
}

export interface StatListProps {
  items: StatListItem[]
  valueSuffix?: string
}

// Alternativa ao gráfico de barra quando há poucas categorias (1-3): uma
// única barra esticada pra preencher o espaço todo fica com aparência
// quebrada, não proporcional aos dados. Aqui cada item é só nome + número
// em destaque, sem forçar um layout de gráfico numa situação que não é
// bem uma distribuição.
export function StatList({ items, valueSuffix }: StatListProps) {
  return (
    <div className="flex flex-col divide-y divide-chalk-dust">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span className="min-w-0 truncate text-sm font-medium text-slate-dark">
            {item.label}
          </span>
          <span className="shrink-0 text-xl font-medium text-chalkboard">
            {item.value}
            {valueSuffix && (
              <span className="ml-1 text-xs font-normal text-slate-muted">{valueSuffix}</span>
            )}
          </span>
        </div>
      ))}
    </div>
  )
}
