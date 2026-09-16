import type { IconType } from 'react-icons'
import { HiOutlineSparkles } from 'react-icons/hi2'
import {
  DEVELOPMENT_LEVEL_LABELS,
  type AggregatedGrowthMapField,
} from '@/services/pedagogicalRecordsService'
import { FIELD_ICONS, LEVEL_FILL_CLASSES } from '@/utils/growthMapVisuals'

export interface GrowthDistributionBarProps {
  field: AggregatedGrowthMapField
}

// Uma barra por Campo de Experiência, com um segmento proporcional por
// nível — a mesma pergunta que o mapa de crescimento responde por aluno
// ("onde a criança está?"), aqui em escala de turma ("quantos alunos estão
// onde?"). Mesma paleta do mapa por aluno (`LEVEL_FILL_CLASSES`), pra ler
// como a mesma escala em dois níveis de agregação, não duas coisas
// diferentes.
export function GrowthDistributionBar({ field }: GrowthDistributionBarProps) {
  const Icon: IconType = FIELD_ICONS[field.experienceField] ?? HiOutlineSparkles
  const total =
    field.exploring + field.developing + field.consolidated + field.notObserved
  const percentOf = (count: number) => (total === 0 ? 0 : (count / total) * 100)
  const observed = total - field.notObserved

  return (
    <div className="flex flex-col gap-2 rounded-xl border-soft border-chalk-dust bg-chalk p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-chalkboard-bg text-chalkboard">
          <Icon className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-dark">{field.experienceField}</p>
          <p className="text-xs text-slate-muted">
            {observed} de {total} aluno(s) já observado(s)
          </p>
        </div>
      </div>

      <div className="flex h-3 overflow-hidden rounded-full bg-chalk-dust">
        {field.exploring > 0 && (
          <div
            className={LEVEL_FILL_CLASSES.exploring}
            style={{ width: `${percentOf(field.exploring)}%` }}
          />
        )}
        {field.developing > 0 && (
          <div
            className={LEVEL_FILL_CLASSES.developing}
            style={{ width: `${percentOf(field.developing)}%` }}
          />
        )}
        {field.consolidated > 0 && (
          <div
            className={LEVEL_FILL_CLASSES.consolidated}
            style={{ width: `${percentOf(field.consolidated)}%` }}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-mid">
        <LegendDot colorClass={LEVEL_FILL_CLASSES.exploring} count={field.exploring}>
          {DEVELOPMENT_LEVEL_LABELS.exploring}
        </LegendDot>
        <LegendDot colorClass={LEVEL_FILL_CLASSES.developing} count={field.developing}>
          {DEVELOPMENT_LEVEL_LABELS.developing}
        </LegendDot>
        <LegendDot colorClass={LEVEL_FILL_CLASSES.consolidated} count={field.consolidated}>
          {DEVELOPMENT_LEVEL_LABELS.consolidated}
        </LegendDot>
        <LegendDot colorClass="bg-chalk-dust" count={field.notObserved}>
          Ainda não observado
        </LegendDot>
      </div>
    </div>
  )
}

function LegendDot({
  colorClass,
  count,
  children,
}: {
  colorClass: string
  count: number
  children: string
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 shrink-0 rounded-full ${colorClass}`} />
      {children} ({count})
    </span>
  )
}
