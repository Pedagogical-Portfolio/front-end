import { forwardRef } from 'react'
import {
  NOT_ASSESSED_SITUATION,
  type ExperienceFieldBlock,
  type StudentOfficialReport,
} from '@/services/assessmentsService'

// Exceção consciente ao design system: reproduz a paleta do documento de governo (tokens --color-official-*).

interface OfficialHeaderProps {
  report: StudentOfficialReport
  // Object URL do logo baixado com autenticação: a rota é protegida, e um <img src> direto não funciona.
  logoUrl?: string | null
}

function OfficialHeader({ report, logoUrl }: OfficialHeaderProps) {
  const { network } = report
  const hasInstitutionalIdentity = Boolean(
    network.brandLine ||
      network.headerLine1 ||
      network.headerLine2 ||
      network.headerLine3,
  )

  if (!hasInstitutionalIdentity) {
    return (
      <header className="mb-4 border-b border-official-border pb-2 text-center">
        <p className="text-sm font-medium tracking-wide uppercase">
          {report.schoolName}
        </p>
      </header>
    )
  }

  return (
    <header className="mb-4 flex items-start justify-between gap-4">
      <div className="flex items-center gap-2">
        {network.hasLogo && logoUrl && (
          <img src={logoUrl} alt="" className="h-12 w-12 object-contain" />
        )}
        {network.brandLine && (
          <span className="text-base leading-tight font-medium tracking-wide uppercase">
            {network.brandLine}
          </span>
        )}
      </div>
      <div className="text-right text-xs leading-snug">
        {network.headerLine1 && <p>{network.headerLine1}</p>}
        {network.headerLine2 && <p>{network.headerLine2}</p>}
        {network.headerLine3 && <p>{network.headerLine3}</p>}
      </div>
    </header>
  )
}

function OfficialFooter({ report }: OfficialHeaderProps) {
  if (!report.network.footerLine) return null
  return (
    <footer className="mt-auto border-t border-official-border pt-1 text-center">
      <p className="text-2xs italic">{report.network.footerLine}</p>
    </footer>
  )
}

// "Não avaliado" em cinza e itálico: é uma decisão, não um grau, e não pode se confundir com C, PC ou NC.
function SituationCell({ value }: { value?: string }) {
  if (value === NOT_ASSESSED_SITUATION) return <span className="text-slate-mid italic">{value}</span>
  return <>{value ?? ''}</>
}

// Bloco que nunca pode ser cortado entre páginas (a paginação é medida).
function ExperienceFieldTable({
  block,
  report,
}: {
  block: ExperienceFieldBlock
  report: StudentOfficialReport
}) {
  const termHeaderColors = [
    'bg-official-term1-header',
    'bg-official-term2-header',
    'bg-official-term3-header',
  ]

  return (
    <section className="mb-4">
      <h2 className="text-xs font-medium tracking-wide uppercase">
        CAMPO DE EXPERIÊNCIA: {block.experienceField.toUpperCase()}
      </h2>
      {/* Sem `table-fixed`: com ele o html2canvas pinta a linha seguinte por cima no PDF. */}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="border border-official-border bg-official-action-header px-1 py-0.5 text-center text-xs font-medium">
              AÇÃO
            </th>
            {report.terms.map((term, index) => (
              <th
                key={term.id}
                className={`w-16 border border-official-border px-1 py-0.5 text-center text-2xs font-medium ${
                  termHeaderColors[index] ?? 'bg-official-term3-header'
                }`}
              >
                {term.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.actions.map((action) => (
            <tr key={action.id}>
              {/* Alinhado à esquerda: o html2canvas não justifica texto corretamente no PDF. */}
              <td className="border border-official-border px-1 py-0.5 text-left text-2xs leading-tight uppercase">
                {action.text}
              </td>
              {report.terms.map((term) => (
                <td
                  key={term.id}
                  className="border border-official-border px-1 py-0.5 text-center text-xs"
                >
                  <SituationCell value={report.situations[`${action.id}:${term.id}`]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}


export function IdentificationBlock({ report }: OfficialHeaderProps) {
  const rows: { label: string; value: string }[] = [
    { label: 'Escola', value: report.schoolName },
    { label: 'Aluno(a)', value: report.student.name },
    { label: 'Turma', value: report.classroomName ?? '—' },
    {
      label: 'Professor(a)',
      value: report.teacherNames.join(', ') || '—',
    },
    { label: 'Ano letivo', value: String(report.academicYear) },
  ]
  return (
    <section className="mb-4">
      <table className="w-full border-collapse">
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th className="w-28 border border-official-border px-1 py-0.5 text-left text-2xs font-medium uppercase">
                {row.label}
              </th>
              <td className="border border-official-border px-1 py-0.5 text-2xs">
                {row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

// Ordem e texto exatos do documento (NC, PC, C), diferente da ordem dos botões na tela.
const OFFICIAL_LEGEND_ROWS: { code: string; name: string; description: string }[] = [
  {
    code: 'NC',
    name: 'Não Consolidado',
    description: 'Quando não demonstra domínio da ação sugerida pelo objetivo.',
  },
  {
    code: 'PC',
    name: 'Parcialmente Consolidado',
    description:
      'Quando demonstra a ação sugerida pelo objetivo, com domínio parcial.',
  },
  {
    code: 'C',
    name: 'Consolidado',
    description: 'Quando demonstra o domínio total da ação sugerida pelo objetivo.',
  },
]

// Linha extra, só nos relatórios que têm "Não avaliado": os demais saem idênticos ao modelo oficial.
const NOT_ASSESSED_LEGEND_ROW = {
  code: 'NA',
  name: 'Não avaliado',
  description: 'Quando o professor optou por não avaliar a ação; a justificativa fica registrada no sistema.',
}

export function LegendBlock({ showNotAssessed = false }: { showNotAssessed?: boolean }) {
  return (
    <section className="mb-4">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="border border-official-border px-1 py-0.5 text-left text-2xs font-medium uppercase">
              Legenda
            </th>
            <th className="border border-official-border px-1 py-0.5 text-left text-2xs font-medium uppercase">
              Descrição da avaliação
            </th>
          </tr>
        </thead>
        <tbody>
          {(showNotAssessed ? [...OFFICIAL_LEGEND_ROWS, NOT_ASSESSED_LEGEND_ROW] : OFFICIAL_LEGEND_ROWS).map((row) => (
            <tr key={row.code}>
              <td className="border border-official-border px-1 py-0.5 text-2xs font-medium">
                {row.code} — {row.name}
              </td>
              <td className="border border-official-border px-1 py-0.5 text-2xs">
                {row.description}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function SignatureBlock({ report }: OfficialHeaderProps) {
  return (
    <section className="mt-6">
      <p className="mb-2 text-2xs font-medium uppercase">Assinaturas:</p>
      {report.terms.map((term) => (
        <div key={term.id} className="mb-4">
          <p className="mb-1 text-2xs">{term.ordinal}ª etapa</p>
          <div className="flex gap-8">
            <div className="flex-1 text-center">
              <div className="mb-1 border-t border-official-border" />
              <p className="text-2xs uppercase">Professora</p>
            </div>
            <div className="flex-1 text-center">
              <div className="mb-1 border-t border-official-border" />
              <p className="text-2xs uppercase">Direção/Coordenação</p>
            </div>
          </div>
        </div>
      ))}
    </section>
  )
}

export interface OfficialPageProps {
  report: StudentOfficialReport
  logoUrl?: string | null
  children: React.ReactNode
}

// Tamanho em mm via style: garante a proporção exata de A4 no canvas.
export const OfficialPage = forwardRef<HTMLDivElement, OfficialPageProps>(
  function OfficialPage({ report, logoUrl, children }, ref) {
    return (
      <div
        ref={ref}
        data-official-frame
        style={{ width: '210mm', minHeight: '297mm' }}
        className="flex flex-col bg-white px-8 py-6 font-sans text-slate-dark"
      >
        <OfficialHeader report={report} logoUrl={logoUrl} />
        {/* Delimita a área útil que a paginação mede. */}
        <div data-official-content className="flex-1">
          {children}
        </div>
        <OfficialFooter report={report} />
      </div>
    )
  },
)

export { ExperienceFieldTable }
