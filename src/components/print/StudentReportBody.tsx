import { GrowthMap } from '@/components/data/GrowthMap'
import {
  DEVELOPMENT_LEVEL_LABELS,
  type StudentReport,
} from '@/services/pedagogicalRecordsService'
import { formatDate } from '@/utils/format'

export interface StudentReportBodyProps {
  report: StudentReport
}

// Miolo do portfólio de um aluno: mapa de crescimento + quadro consolidado
// da BNCC + registros em ordem cronológica. Compartilhado entre o relatório
// individual e o portfólio da turma inteira, para que os dois documentos
// nunca divirjam.
export function StudentReportBody({ report }: StudentReportBodyProps) {
  return (
    <>
      {report.growthMap.fields.length > 0 && (
        <section className="print-block mb-6">
          <h2 className="mb-3 text-sm font-medium text-slate-dark">
            Mapa de crescimento
          </h2>
          <GrowthMap data={report.growthMap} />
        </section>
      )}

      {report.competencySummary.length > 0 && (
        <section className="print-block mb-6">
          <h2 className="mb-3 text-sm font-medium text-slate-dark">
            Campos de Experiência trabalhados
          </h2>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-chalk-dust">
                <th className="print-muted py-2 pr-3 text-xs font-medium text-slate-soft">
                  Competência
                </th>
                <th className="print-muted py-2 pr-3 text-xs font-medium text-slate-soft">
                  Registros
                </th>
                <th className="print-muted py-2 text-xs font-medium text-slate-soft">
                  Nível mais recente
                </th>
              </tr>
            </thead>
            <tbody>
              {report.competencySummary.map((item) => (
                <tr key={item.competencyId} className="border-b border-chalk-dust">
                  <td className="py-2 pr-3">
                    <span className="font-mono text-xs text-chalkboard">{item.code}</span>
                    <span className="print-muted ml-2 text-slate-mid">
                      {item.description}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-dark">{item.occurrences}</td>
                  <td className="py-2 text-slate-dark">
                    {item.latestLevel ? DEVELOPMENT_LEVEL_LABELS[item.latestLevel] : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-medium text-slate-dark">Registros do período</h2>
        <div className="flex flex-col gap-4">
          {report.records.map((record) => (
            <div key={record.id} className="print-block border-l-2 border-chalk-dust pl-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-sm font-medium text-slate-dark">
                  {formatDate(record.recordedAt)}
                </span>
                <span className="print-muted text-xs text-slate-soft">
                  {record.recordType === 'evaluative' ? 'Avaliativo' : 'Informativo'}
                  {record.isDevelopmentMilestone && ' · Marco de desenvolvimento'}
                </span>
              </div>
              <p className="print-muted mt-1 text-sm leading-relaxed text-slate-mid">
                {record.description}
              </p>
              {record.competencies && record.competencies.length > 0 && (
                <p className="print-muted mt-1 text-xs text-slate-soft">
                  {record.competencies
                    .map((competency) =>
                      competency.developmentLevel
                        ? `${competency.code} (${DEVELOPMENT_LEVEL_LABELS[competency.developmentLevel]})`
                        : competency.code,
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
