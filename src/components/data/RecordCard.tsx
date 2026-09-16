import { Link } from 'react-router-dom'
import { HiOutlineClock, HiOutlinePencilSquare, HiOutlineSparkles, HiOutlineUser } from 'react-icons/hi2'
import { Avatar, Badge, Card, SpeakButton } from '@/components/ui'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import {
  DEVELOPMENT_LEVEL_BADGE_VARIANT,
  DEVELOPMENT_LEVEL_HINTS,
  DEVELOPMENT_LEVEL_LABELS,
  type ObservedCompetency,
} from '@/services/pedagogicalRecordsService'

// Para quem o cartão está sendo renderizado. O Professor lê o código da BNCC
// como referência de trabalho; o Responsável precisa de linguagem corrente.
export type RecordAudience = 'teacher' | 'guardian'

export interface RecordCardProps {
  studentName: string
  description: string
  recordType: 'evaluative' | 'informative'
  isDevelopmentMilestone: boolean
  recordedAt?: string
  // Competências da BNCC observadas neste registro, com o nível.
  competencies?: ObservedCompetency[]
  // Nome de quem registrou — mostrado ao Responsável, omitido para o
  // próprio Professor (ele já sabe que o registro é dele).
  authorLabel?: string
  isPending?: boolean
  audience?: RecordAudience
  // Só o Professor edita, e só um registro já sincronizado (com id de
  // verdade) — por isso a própria página decide quando passar isto, em vez
  // do card assumir uma regra de RBAC que não é dele.
  editHref?: string
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

// Cartão de registro pedagógico, compartilhado entre "Meus registros"
// (Professor) e a timeline do Responsável — um só formato para a mesma
// informação, em vez de duas leituras diferentes do mesmo dado.
export function RecordCard({
  studentName,
  description,
  recordType,
  isDevelopmentMilestone,
  recordedAt,
  competencies = [],
  authorLabel,
  isPending = false,
  audience = 'teacher',
  editHref,
}: RecordCardProps) {
  const isEvaluative = recordType === 'evaluative'
  const isGuardian = audience === 'guardian'

  return (
    <Card
      className={cn(
        'flex flex-col gap-3 p-0',
        isPending && 'border-dashed',
        // Marco de desenvolvimento ganha uma faixa lateral: destaca a
        // conquista sem precisar ler os selos.
        isDevelopmentMilestone && 'border-l-4 border-l-pencil',
      )}
    >
      <div className="flex items-start gap-3 px-4 pt-3">
        <Avatar name={studentName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-dark">{studentName}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-muted">
            {recordedAt && (
              <span className="inline-flex items-center gap-1">
                <HiOutlineClock className="h-3.5 w-3.5" />
                {formatDate(recordedAt)} · {formatTime(recordedAt)}
              </span>
            )}
            {authorLabel && (
              <span className="inline-flex items-center gap-1 truncate">
                <HiOutlineUser className="h-3.5 w-3.5" />
                {authorLabel}
              </span>
            )}
          </div>
        </div>
        {isPending && <Badge variant="highlight">Pendente</Badge>}
      </div>

      <p className="px-4 text-sm leading-relaxed text-slate-dark">{description}</p>

      {isGuardian && (
        <div className="px-4">
          <SpeakButton text={description} className="self-start" />
        </div>
      )}

      {competencies.length > 0 && (
        <div className="flex flex-col gap-1.5 px-4">
          <p className="text-label font-medium text-slate-soft">
            {isGuardian ? 'O que foi observado' : 'Campos de Experiência (BNCC)'}
          </p>
          {competencies.map((competency) => (
            <div
              key={competency.competencyId}
              className="flex flex-col gap-1 rounded-lg bg-chalk px-2.5 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                {/* O Campo de Experiência vem primeiro: é o nome legível da
                    área. O código da BNCC é jargão técnico e só aparece para o
                    Professor — para o Responsável ele não comunica nada. */}
                <span className="min-w-0 flex-1 text-xs font-medium text-chalkboard">
                  {competency.experienceField}
                </span>
                {competency.developmentLevel ? (
                  <Badge variant={DEVELOPMENT_LEVEL_BADGE_VARIANT[competency.developmentLevel]}>
                    {DEVELOPMENT_LEVEL_LABELS[competency.developmentLevel]}
                  </Badge>
                ) : (
                  <Badge variant="neutral">Ainda não avaliado</Badge>
                )}
              </div>
              <span className="text-xs text-slate-mid">{competency.description}</span>
              {isGuardian
                ? competency.developmentLevel && (
                    <span className="text-xs text-slate-muted">
                      {DEVELOPMENT_LEVEL_HINTS[competency.developmentLevel]}
                    </span>
                  )
                : (
                    <span className="font-mono text-2xs text-slate-muted">
                      {competency.code}
                    </span>
                  )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-chalk-dust px-4 py-3">
        <Badge variant="tag">{isEvaluative ? 'Avaliativo' : 'Informativo'}</Badge>
        {isDevelopmentMilestone && (
          <Badge variant="highlight">
            <HiOutlineSparkles className="mr-1 h-3 w-3" />
            Marco de desenvolvimento
          </Badge>
        )}
        {isPending && (
          <span className="ml-auto text-xs text-slate-muted">Aguardando sincronização</span>
        )}
        {editHref && (
          <Link
            to={editHref}
            className="ml-auto inline-flex items-center gap-1 rounded text-xs text-chalkboard transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
          >
            <HiOutlinePencilSquare className="h-3.5 w-3.5" />
            Editar
          </Link>
        )}
      </div>
    </Card>
  )
}
