import { Badge, Card } from '@/components/ui'
import {
  DEVELOPMENT_LEVEL_BADGE_VARIANT,
  DEVELOPMENT_LEVEL_HINTS,
  DEVELOPMENT_LEVEL_LABELS,
  type DevelopmentLevel,
} from '@/services/pedagogicalRecordsService'

const LEVELS: DevelopmentLevel[] = ['exploring', 'developing', 'consolidated']

// Explica a escala de acompanhamento sem exigir vocabulário pedagógico: o
// Responsável vê os mesmos selos que aparecem nos registros, com o que cada
// um significa na prática.
export function DevelopmentLevelLegend() {
  return (
    <Card className="mb-5">
      <p className="mb-2 text-label font-medium text-slate-dark">
        Como ler o acompanhamento
      </p>
      <ul className="flex flex-col gap-2">
        {LEVELS.map((level) => (
          <li key={level} className="flex items-start gap-2">
            <Badge variant={DEVELOPMENT_LEVEL_BADGE_VARIANT[level]}>
              {DEVELOPMENT_LEVEL_LABELS[level]}
            </Badge>
            <span className="min-w-0 flex-1 text-xs text-slate-mid">
              {DEVELOPMENT_LEVEL_HINTS[level]}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-muted">
        Os níveis mostram o momento da criança em cada área — não são nota nem
        comparação com a turma.
      </p>
    </Card>
  )
}
