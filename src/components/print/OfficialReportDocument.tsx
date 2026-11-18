import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { reportHasNotAssessed, type StudentOfficialReport } from '@/services/assessmentsService'
import {
  ExperienceFieldTable,
  IdentificationBlock,
  LegendBlock,
  OfficialPage,
  SignatureBlock,
} from './OfficialAssessmentReport'

// 1mm em px a 96dpi, a mesma conversão do navegador.
const PX_PER_MM = 96 / 25.4
const A4_HEIGHT_PX = 297 * PX_PER_MM
// Margem para arredondamento de subpixel.
const SAFETY_MARGIN_PX = 8

interface DocumentBlock {
  key: string
  node: ReactNode
}

// Cada bloco é indivisível; legenda e assinaturas formam um bloco só.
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
        <LegendBlock showNotAssessed={reportHasNotAssessed(report)} />
        <SignatureBlock report={report} />
      </>
    ),
  })
  return blocks
}

function paginate(heights: number[], availableHeight: number): number[][] {
  const pages: number[][] = []
  let current: number[] = []
  let used = 0

  heights.forEach((height, index) => {
    // Bloco maior que a folha vai sozinho na página.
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
  onPagesReady?: (pages: HTMLDivElement[]) => void
}

// Duas passadas: mede tudo fora da tela, depois distribui os blocos em folhas A4.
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
  // Compara o valor anterior, não uma flag: o StrictMode roda o efeito duas vezes.
  const previousReportRef = useRef(report)

  useLayoutEffect(() => {
    if (pages !== null) return
    const measureRoot = measureRef.current
    if (!measureRoot) return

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
    // Fora da tela (não display:none, que zeraria as alturas), com a largura da folha real.
    return (
      <div
        ref={measureRef}
        aria-hidden="true"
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
