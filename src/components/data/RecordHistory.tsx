import { HiOutlineClock } from 'react-icons/hi2'
import type { RecordHistoryEntry } from '@/services/pedagogicalRecordsService'
import { formatDate } from '@/utils/format'

const ACTION_LABELS: Record<string, string> = {
  'PedagogicalRecord.update': 'Registro editado',
  'PedagogicalRecord.toggleStatus': 'Status alterado',
  'PedagogicalRecord.createBatch': 'Registro criado',
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

export interface RecordHistoryProps {
  entries: RecordHistoryEntry[]
}

// Histórico de edições de um registro, reaproveitando a auditoria que o
// sistema já grava em toda escrita — sem isso, "o que mudou e quando" só
// existia no log interno do Suporte, invisível para quem de fato edita o
// registro.
export function RecordHistory({ entries }: RecordHistoryProps) {
  if (entries.length === 0) {
    return <p className="text-sm text-slate-muted">Nenhuma edição registrada ainda.</p>
  }

  return (
    <ul className="flex flex-col divide-y divide-chalk-dust">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
          <HiOutlineClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-soft" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-dark">
              {ACTION_LABELS[entry.action] ?? entry.action}
              {entry.authorName && (
                <span className="text-slate-mid"> por {entry.authorName}</span>
              )}
            </p>
            {entry.changeSummary && (
              <p className="text-xs text-slate-mid">{entry.changeSummary}</p>
            )}
            <p className="text-xs text-slate-muted">
              {formatDate(entry.createdAt)} · {formatTime(entry.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
