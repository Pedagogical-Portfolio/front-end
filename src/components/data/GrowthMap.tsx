import { motion } from 'motion/react'
import { HiOutlineSparkles } from 'react-icons/hi2'
import { InfoTooltip } from '@/components/ui'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import { FIELD_ICONS, LEVEL_FILL_CLASSES } from '@/utils/growthMapVisuals'
import {
  DEVELOPMENT_LEVEL_HINTS,
  DEVELOPMENT_LEVEL_LABELS,
  type DevelopmentLevel,
  type GrowthMap as GrowthMapData,
  type GrowthMapField,
} from '@/services/pedagogicalRecordsService'

const LEVELS: DevelopmentLevel[] = ['exploring', 'developing', 'consolidated']

export interface GrowthMapProps {
  data: GrowthMapData
  emptyMessage?: string
}

// Visão de progresso por Campo de Experiência, em vez da lista crua de
// registros — cada campo mostra uma trilha de 3 estágios (o nível mais alto
// já demonstrado) e uma fileira de pontinhos com o histórico real de
// observações, para quem quiser ver a variação ao longo do tempo.
export function GrowthMap({ data, emptyMessage }: GrowthMapProps) {
  if (data.fields.length === 0) {
    return (
      <p className="text-sm text-slate-muted">
        {emptyMessage ?? 'Ainda não há observações com nível registrado.'}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {data.fields.map((field) => (
        <GrowthMapFieldCard key={field.experienceField} field={field} />
      ))}
    </div>
  )
}

function GrowthMapFieldCard({ field }: { field: GrowthMapField }) {
  const Icon = FIELD_ICONS[field.experienceField] ?? HiOutlineSparkles
  const currentIndex = field.currentLevel ? LEVELS.indexOf(field.currentLevel) : -1

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      // bg-chalk, não branco: este card aparece tanto direto sobre a
      // página (chalk) quanto dentro do relatório imprimível (que já é uma
      // folha branca) — chalk se diferencia dos dois sem depender só da
      // borda.
      className="rounded-xl border-soft border-chalk-dust bg-chalk p-4 transition-colors hover:border-chalkboard-light"
    >
      <div className="flex items-start gap-3">
        <motion.span
          whileHover={{ rotate: -8, scale: 1.08 }}
          transition={{ duration: 0.15 }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-chalkboard-bg text-chalkboard"
        >
          <Icon className="h-4.5 w-4.5" />
        </motion.span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-medium text-slate-dark">{field.experienceField}</p>
            {field.currentLevel && (
              <InfoTooltip
                text={`Nível atual: ${DEVELOPMENT_LEVEL_LABELS[field.currentLevel]} — ${DEVELOPMENT_LEVEL_HINTS[field.currentLevel]}`}
                label={`Sobre o nível em ${field.experienceField}`}
              />
            )}
          </div>

          <div className="mt-3 flex items-center gap-1.5">
            {LEVELS.map((level, index) => {
              const isReached = index <= currentIndex
              return (
                <div key={level} className="flex flex-1 flex-col items-center gap-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-chalk-dust">
                    {isReached && (
                      <motion.div
                        className={cn('h-full rounded-full', LEVEL_FILL_CLASSES[level])}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.4, ease: 'easeOut', delay: index * 0.08 }}
                        style={{ transformOrigin: 'left' }}
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-2xs',
                      index === currentIndex
                        ? 'font-medium text-slate-dark'
                        : 'text-slate-muted',
                    )}
                  >
                    {DEVELOPMENT_LEVEL_LABELS[level]}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {field.timeline.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-chalk-dust pt-3">
          <span className="mr-1 text-2xs text-slate-muted">Histórico:</span>
          {field.timeline.map((entry, index) => (
            <span
              key={`${entry.recordedAt}-${entry.competencyCode}-${index}`}
              title={`${formatDate(entry.recordedAt)} — ${DEVELOPMENT_LEVEL_LABELS[entry.level]} (${entry.competencyCode})`}
              className={cn('h-2 w-2 rounded-full', LEVEL_FILL_CLASSES[entry.level])}
            />
          ))}
        </div>
      )}
    </motion.div>
  )
}
