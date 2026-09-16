import type { ReactNode } from 'react'
import { Card } from '@/components/ui'

export interface TodayHighlightItem {
  icon: ReactNode
  text: ReactNode
}

// Resumo do dia acima dos cards de atalho da Início — só aparece quando há
// algo de fato relevante (aniversariante hoje/na semana, comunicado
// aguardando confirmação); nada pra mostrar, nenhum card vazio.
export function TodayHighlights({ items }: { items: TodayHighlightItem[] }) {
  if (items.length === 0) return null
  return (
    <Card className="mb-4 flex flex-col gap-2.5">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2.5 text-sm text-slate-dark">
          <span className="mt-0.5 shrink-0 text-lg text-pencil-deep">{item.icon}</span>
          <span className="min-w-0">{item.text}</span>
        </div>
      ))}
    </Card>
  )
}
