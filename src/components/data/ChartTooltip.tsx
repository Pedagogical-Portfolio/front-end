export interface ChartTooltipEntry {
  color?: string
  name?: string | number
  value?: number | string
  payload?: Record<string, unknown>
}

export interface ChartTooltipProps {
  active?: boolean
  label?: string
  payload?: ChartTooltipEntry[]
  // Formata cada linha (uma por série presente no ponto/barra sob o
  // cursor) — sem isso, cai no padrão "nome: valor".
  formatEntry?: (entry: ChartTooltipEntry) => string
}

// Substitui a caixinha padrão do Recharts (cinza, sem raio, sem relação
// nenhuma com o resto do app) por algo do próprio design system — mesma
// borda/raio/sombra suave usada em popover e menu, nunca a caixa genérica.
export function ChartTooltip({ active, label, payload, formatEntry }: ChartTooltipProps) {
  if (!active || !payload?.length) return null

  return (
    <div className="max-w-60 rounded-lg border-soft border-chalk-dust bg-white px-3 py-2 shadow-soft">
      {label && <p className="mb-1 text-xs font-medium text-slate-dark">{label}</p>}
      <div className="flex flex-col gap-1">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center gap-1.5 text-xs text-slate-mid">
            {entry.color && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
            )}
            <span>{formatEntry ? formatEntry(entry) : `${entry.name}: ${entry.value}`}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
