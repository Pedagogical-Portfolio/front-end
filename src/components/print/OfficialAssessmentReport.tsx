import { forwardRef } from 'react'
import type {
  ExperienceFieldBlock,
  StudentOfficialReport,
} from '@/services/assessmentsService'

// Reprodução do relatório oficial impresso da secretaria (avaliação por
// Campo de Experiência / BNCC).
//
// EXCEÇÃO CONSCIENTE à identidade visual do app: este componente usa a
// paleta e a tipografia do DOCUMENTO DE GOVERNO (cabeçalhos amarelo/ciano/
// verde, texto em caixa alta justificado, bordas pretas), não a estética de
// sala de aula do sistema. O objetivo declarado é que o PDF gerado seja
// praticamente indistinguível do papel que a secretaria já usa — o design
// system governa a tela ao redor, não o documento em si. As cores vivem em
// tokens `--color-official-*` no index.css, nunca em valores arbitrários.

interface OfficialHeaderProps {
  report: StudentOfficialReport
  // Object URL do logo já baixado com autenticação (ver
  // fetchNetworkLogoObjectUrl) — a rota do logo é protegida, então um
  // <img src> apontando direto para a API não funcionaria.
  logoUrl?: string | null
}

function OfficialHeader({ report, logoUrl }: OfficialHeaderProps) {
  const { network } = report
  // Sem identidade configurada, o documento sai com cabeçalho neutro
  // (Cenário 1): só o nome da escola, sem logo e sem textos de prefeitura.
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

// Uma tabela por Campo de Experiência — o bloco que NUNCA pode ser cortado
// entre duas páginas (por isso a paginação é medida, ver OfficialReportPages).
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
      {/*
        SEM `table-fixed`, de propósito: é a causa confirmada da sobreposição
        de texto no PDF gerado. Com `table-fixed` + `border-collapse` e uma
        célula cujo texto quebra em várias linhas, o `html2canvas` mede a
        altura da linha ANTES do texto terminar de quebrar e pinta a linha
        seguinte por cima — a célula em si ficava certa na tela, só a
        exportação saía errada. Nenhuma outra tabela de impressão do projeto
        usa `table-fixed` (ver PrintableTable/StudentReportBody), e são
        justamente essas que sempre exportaram corretamente.
        Em `table-layout: auto`, a largura das colunas de etapa continua
        fixa (o conteúdo — C/PC/NC — nunca precisa de mais que isso), e a
        altura de cada linha volta a ser calculada pelo `html2canvas` a
        partir do conteúdo real, crescendo o quanto for preciso.
      */}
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
              {/* Caixa alta, alinhado à esquerda (não justificado). A
                  pré-visualização em tela com text-justify sempre saiu
                  perfeita — o navegador sabe justificar; quem não sabe é o
                  html2canvas, que reimplementa layout de texto por conta
                  própria pra pintar no canvas e não recalcula a
                  justificação corretamente. O resultado no PDF era texto
                  de uma linha sobrepondo a linha seguinte, mesmo com a
                  altura da linha já correta (bug diferente do que o
                  table-fixed causava, embora com sintoma parecido).
                  Alinhado à esquerda funciona nos dois — tela e PDF —
                  porque não depende de recálculo de espaçamento. */}
              <td className="border border-official-border px-1 py-0.5 text-left text-2xs leading-tight uppercase">
                {action.text}
              </td>
              {report.terms.map((term) => (
                <td
                  key={term.id}
                  className="border border-official-border px-1 py-0.5 text-center text-xs"
                >
                  {/* Vazio = etapa ainda não avaliada, nunca um código. */}
                  {report.situations[`${action.id}:${term.id}`] ?? ''}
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

// Ordem e texto exatos do documento oficial (página recebida depois da
// primeira leva) — NC, PC, C nessa ordem, com a "Descrição da avaliação"
// literal. Não reaproveita ASSESSMENT_SITUATION_LABELS porque aquele objeto
// governa também a ordem dos botões na tela de preenchimento (C, PC, NC) —
// mudar a ordem ali só porque a legenda do papel é diferente reordenaria
// botões que não têm nada a ver com este documento.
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

// Fica junto das assinaturas, no fim do documento — não com a
// identificação no início. É onde ela aparece no papel de verdade.
export function LegendBlock() {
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
          {OFFICIAL_LEGEND_ROWS.map((row) => (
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

// Uma folha A4. O tamanho fixo em milímetros (via style, não classe) é o
// que garante que o canvas gerado tenha a proporção exata de uma A4 — o
// PDF então recebe a página inteira, sem corte por altura.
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
        {/* `data-official-content` delimita a área útil: a paginação mede a
            diferença entre a folha e este bloco para saber quanto o
            cabeçalho/rodapé/padding já consomem. */}
        <div data-official-content className="flex-1">
          {children}
        </div>
        <OfficialFooter report={report} />
      </div>
    )
  },
)

export { ExperienceFieldTable }
