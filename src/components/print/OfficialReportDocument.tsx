import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { StudentOfficialReport } from '@/services/assessmentsService'
import {
  ExperienceFieldTable,
  IdentificationBlock,
  LegendBlock,
  OfficialPage,
  SignatureBlock,
} from './OfficialAssessmentReport'

// 1mm em px a 96dpi — o navegador desenha "210mm" usando esta conversão,
// então a matemática de paginação precisa usar a mesma.
const PX_PER_MM = 96 / 25.4
const A4_HEIGHT_PX = 297 * PX_PER_MM
// Margem de segurança: arredondamento de subpixel e a borda inferior da
// última tabela não podem empurrar conteúdo para fora da folha.
const SAFETY_MARGIN_PX = 8

interface DocumentBlock {
  key: string
  node: ReactNode
}

// Monta os blocos na ordem do documento oficial. Cada um é indivisível: a
// paginação escolhe em qual folha ele cai, nunca o parte no meio.
//
// Legenda fica junto das ASSINATURAS, no fim — não junto da identificação
// no início. É onde ela aparece no documento oficial de verdade (depois da
// última tabela de campo de experiência), confirmado na página recebida
// com o 5º campo. As duas viram um bloco só pra nunca ficarem separadas
// por uma quebra de página, do mesmo jeito que identificação já era um
// bloco único antes.
function buildBlocks(report: StudentOfficialReport): DocumentBlock[] {
  const blocks: DocumentBlock[] = [
    {
      key: 'identification',
      node: <IdentificationBlock report={report} />,
    },
  ]
  for (const field of report.fields) {
    blocks.push({
      key: field.experienceField,
      node: <ExperienceFieldTable block={field} report={report} />,
    })
  }
  blocks.push({
    key: 'legend-and-signatures',
    node: (
      <>
        <LegendBlock />
        <SignatureBlock report={report} />
      </>
    ),
  })
  return blocks
}

// Distribui os blocos em folhas, respeitando a altura útil de uma A4.
function paginate(heights: number[], availableHeight: number): number[][] {
  const pages: number[][] = []
  let current: number[] = []
  let used = 0

  heights.forEach((height, index) => {
    // Bloco maior que a folha inteira: não há como não estourar, então vai
    // sozinho na página (melhor uma folha cheia do que quebrar a tabela).
    const fits = used + height <= availableHeight
    if (!fits && current.length > 0) {
      pages.push(current)
      current = []
      used = 0
    }
    current.push(index)
    used += height
  })

  if (current.length > 0) pages.push(current)
  return pages
}

export interface OfficialReportDocumentProps {
  report: StudentOfficialReport
  logoUrl?: string | null
  // Recebe os elementos de cada folha, na ordem — é o que a geração de PDF
  // consome (uma página do PDF por elemento).
  onPagesReady?: (pages: HTMLDivElement[]) => void
}

// Renderiza o relatório oficial já paginado em folhas A4.
//
// Faz isso em duas passadas porque a altura de cada tabela depende do texto
// real das ações (que varia bastante) e do quanto o navegador quebra as
// linhas — estimar em código daria erro acumulado e acabaria cortando uma
// tabela. Passada 1: renderiza tudo fora da tela e MEDE. Passada 2:
// distribui os blocos medidos em folhas.
export function OfficialReportDocument({
  report,
  logoUrl,
  onPagesReady,
}: OfficialReportDocumentProps) {
  const blocks = useMemo(() => buildBlocks(report), [report])
  const [pages, setPages] = useState<number[][] | null>(null)

  const measureRef = useRef<HTMLDivElement>(null)
  const blockRefs = useRef<(HTMLDivElement | null)[]>([])
  const pageRefs = useRef<(HTMLDivElement | null)[]>([])
  // Guarda o valor ANTERIOR de `report`, não uma flag booleana "já passou
  // da primeira vez". Uma flag booleana quebra sob o StrictMode do React,
  // que roda todo useLayoutEffect duas vezes de propósito em
  // desenvolvimento: a flag já estaria marcada como "passou" na 2ª chamada
  // mesmo sem `report` ter mudado de fato, disparando o reset e deixando o
  // documento preso pra sempre na passagem de medição (invisível de
  // propósito) — exatamente o bug que este efeito existe pra evitar.
  // Comparando o valor em si, a 2ª chamada do StrictMode vê o mesmo
  // `report` de antes e não faz nada.
  const previousReportRef = useRef(report)

  useLayoutEffect(() => {
    if (pages !== null) return
    const measureRoot = measureRef.current
    if (!measureRoot) return

    // Altura útil = folha menos o que a moldura (cabeçalho + rodapé +
    // paddings) já consome, medido no DOM em vez de estimado.
    const frame = measureRoot.querySelector('[data-official-frame]')
    const content = measureRoot.querySelector('[data-official-content]')
    const frameHeight = frame?.getBoundingClientRect().height ?? A4_HEIGHT_PX
    const contentHeight = content?.getBoundingClientRect().height ?? 0
    const chromeHeight = Math.max(0, frameHeight - contentHeight)
    const available = A4_HEIGHT_PX - chromeHeight - SAFETY_MARGIN_PX

    const heights = blocks.map(
      (_, index) => blockRefs.current[index]?.getBoundingClientRect().height ?? 0,
    )
    setPages(paginate(heights, available))
  }, [blocks, pages])

  // Nova medição sempre que o conteúdo mudar de fato (outro aluno, outro
  // catálogo) — nunca na primeira renderização, que já tem seu próprio
  // efeito de medição cuidando disso.
  useLayoutEffect(() => {
    if (previousReportRef.current === report) {
      return
    }
    previousReportRef.current = report
    setPages(null)
  }, [report])

  useLayoutEffect(() => {
    if (!pages || !onPagesReady) return
    const elements = pageRefs.current.filter(
      (element): element is HTMLDivElement => element !== null,
    )
    if (elements.length === pages.length) onPagesReady(elements)
  }, [pages, onPagesReady])

  if (pages === null) {
    // Passada de medição: fora da tela (não `display:none`, que zeraria
    // todas as alturas), com a MESMA largura da folha real para as quebras
    // de linha baterem com as da renderização final.
    return (
      <div
        ref={measureRef}
        aria-hidden="true"
        // Posição via style, não classe: deslocar para fora da tela é
        // mecânica de medição, não token de layout (e o CLAUDE.md proíbe
        // valor arbitrário em colchetes no Tailwind).
        style={{ position: 'fixed', top: '-10000px', left: 0, opacity: 0 }}
        className="pointer-events-none"
      >
        <OfficialPage report={report} logoUrl={logoUrl}>
          {blocks.map((block, index) => (
            <div
              key={block.key}
              ref={(element) => {
                blockRefs.current[index] = element
              }}
            >
              {block.node}
            </div>
          ))}
        </OfficialPage>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {pages.map((blockIndexes, pageIndex) => (
        <OfficialPage
          key={pageIndex}
          report={report}
          logoUrl={logoUrl}
          ref={(element) => {
            pageRefs.current[pageIndex] = element
          }}
        >
          {blockIndexes.map((blockIndex) => (
            <div key={blocks[blockIndex].key}>{blocks[blockIndex].node}</div>
          ))}
        </OfficialPage>
      ))}
    </div>
  )
}
