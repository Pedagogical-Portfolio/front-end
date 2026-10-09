import { useEffect, useRef, useState, type ReactNode } from 'react'
import { jsPDF } from 'jspdf'
import html2canvas from 'html2canvas'
import { useQuery } from '@tanstack/react-query'
import { HiAcademicCap, HiOutlineArrowDownTray } from 'react-icons/hi2'
import { Button } from '@/components/ui'
import { cn } from '@/utils/cn'
import { fetchEducationNetwork, fetchEducationNetworkLogo } from '@/services/educationNetworkService'
import { buildPdfFilename } from '@/utils/pdfFilename'

export interface SignatureLine {
  label: string
}

// Identidade da escola/rede — mesmo dado que o cabeçalho do relatório
// oficial da BNCC já usa (OfficialHeader, components/print/OfficialAssessmentReport.tsx),
// aqui SEM a paleta/layout exclusivos daquele documento (decisão
// confirmada: só a identidade é reaproveitada, não a "exceção consciente"
// de cor do documento de governo). Quando nada está configurado, mostra só
// o nome — mesmo fallback "cabeçalho neutro" do relatório oficial.
export interface PrintableSheetIdentity {
  name: string
  brandLine: string | null
  headerLine1: string | null
  headerLine2: string | null
  headerLine3: string | null
  logoUrl: string | null
}

export interface PrintableSheetProps {
  title: string
  subtitle?: string
  // Pares rótulo→valor do cabeçalho (turma, período, total de linhas).
  facts?: { label: string; value: string }[]
  // Controles que ficam na tela e somem no PDF (filtros, voltar).
  controls?: ReactNode
  downloadDisabled?: boolean
  downloadLabel?: string
  signatures?: SignatureLine[]
  className?: string
  children: ReactNode
}

function formatIssuedAt(): string {
  return new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const PDF_PAGE_WIDTH_MM = 210 // A4
const PDF_PAGE_HEIGHT_MM = 297 // A4

// Baixa o conteúdo como PDF de verdade em vez de abrir o diálogo de
// impressão do navegador (decisão revista — a versão anterior dependia da
// pessoa escolher "Salvar como PDF" na caixa de impressão, o que não ficou
// claro como "baixar o arquivo"). html2canvas tira uma "foto" do documento
// já renderizado na tela — reaproveita 100% do layout/CSS existente — e o
// jsPDF fatia essa imagem em páginas do tamanho de uma folha A4, já que o
// canvas resultante não tem paginação própria. Limitação conhecida: como o
// corte é por altura fixa, um bloco de conteúdo bem no limite de uma página
// pode ficar dividido entre duas — aceitável pelo ganho de não precisar de
// uma biblioteca de PDF vetorial (que exigiria reescrever o conteúdo das
// telas imprimíveis num sistema de layout separado do Tailwind).
async function buildPdfFromElement(element: HTMLElement): Promise<jsPDF | null> {
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
  })

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const imageWidthMm = PDF_PAGE_WIDTH_MM
  const pageHeightPx = (PDF_PAGE_HEIGHT_MM * canvas.width) / imageWidthMm

  const pageCanvas = document.createElement('canvas')
  pageCanvas.width = canvas.width
  const pageContext = pageCanvas.getContext('2d')
  if (!pageContext) return null

  let renderedHeightPx = 0
  let isFirstPage = true
  while (renderedHeightPx < canvas.height) {
    const sliceHeightPx = Math.min(pageHeightPx, canvas.height - renderedHeightPx)
    pageCanvas.height = sliceHeightPx
    pageContext.clearRect(0, 0, pageCanvas.width, sliceHeightPx)
    pageContext.drawImage(
      canvas,
      0,
      renderedHeightPx,
      canvas.width,
      sliceHeightPx,
      0,
      0,
      canvas.width,
      sliceHeightPx,
    )

    if (!isFirstPage) pdf.addPage()
    const sliceHeightMm = (sliceHeightPx * imageWidthMm) / canvas.width
    pdf.addImage(
      pageCanvas.toDataURL('image/jpeg', 0.92),
      'JPEG',
      0,
      0,
      imageWidthMm,
      sliceHeightMm,
    )

    renderedHeightPx += sliceHeightPx
    isFirstPage = false
  }

  return pdf
}

async function downloadElementAsPdf(element: HTMLElement, fileName: string): Promise<void> {
  const pdf = await buildPdfFromElement(element)
  if (!pdf) return
  pdf.save(fileName)
}

// Moldura comum de todo documento baixável: cabeçalho, dados de emissão,
// corpo e assinaturas.
export function PrintableSheet({
  title,
  subtitle,
  facts = [],
  controls,
  downloadDisabled = false,
  downloadLabel = 'Baixar PDF',
  signatures = [],
  className,
  children,
}: PrintableSheetProps) {
  const articleRef = useRef<HTMLElement>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  // Identidade da escola buscada aqui dentro — não pelas páginas que usam
  // PrintableSheet — pra ser exatamente um componente único e
  // compartilhado (nenhum outro lugar do sistema precisa saber que esse
  // dado existe). Mesma fonte que a tela de "Identidade" da rede já grava.
  const networkQuery = useQuery({
    queryKey: ['education-network'],
    queryFn: fetchEducationNetwork,
    staleTime: Infinity,
  })
  const hasLogo = Boolean(networkQuery.data?.logoPath)
  const logoQuery = useQuery({
    queryKey: ['education-network-logo'],
    queryFn: fetchEducationNetworkLogo,
    enabled: hasLogo,
    staleTime: Infinity,
  })

  useEffect(() => {
    const url = logoQuery.data
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [logoQuery.data])

  const identity: PrintableSheetIdentity | undefined = networkQuery.data
    ? {
        name: networkQuery.data.name,
        brandLine: networkQuery.data.brandLine,
        headerLine1: networkQuery.data.headerLine1,
        headerLine2: networkQuery.data.headerLine2,
        headerLine3: networkQuery.data.headerLine3,
        logoUrl: logoQuery.data ?? null,
      }
    : undefined

  // Espera o logo carregar antes de liberar o download — html2canvas
  // fotografa o DOM como está no momento do clique; sem essa espera, um
  // clique rápido geraria o PDF sem a logo (mesma cautela já usada em
  // OfficialReportPage).
  const isWaitingForLogo = hasLogo && logoQuery.isLoading

  const handleDownload = async () => {
    if (!articleRef.current) return
    setIsGenerating(true)
    try {
      await downloadElementAsPdf(articleRef.current, buildPdfFilename([title]))
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <>
      <div className="print-hidden mb-6 flex flex-col gap-4">
        {controls}
        <div>
          <Button
            leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
            onClick={handleDownload}
            disabled={downloadDisabled || isWaitingForLogo}
            isLoading={isGenerating}
          >
            {downloadLabel}
          </Button>
        </div>
      </div>

      <article
        ref={articleRef}
        className={cn(
          'print-sheet rounded-xl border-soft border-chalk-dust bg-white p-8',
          className,
        )}
      >
        <header className="print-block mb-6 border-b-2 border-chalkboard pb-4">
          {/* Letreiro institucional: logo+nome à ESQUERDA, bloco de
              endereço/secretaria à DIREITA — mesmo layout do cabeçalho do
              relatório oficial (utils/officialReportPdf.ts#drawHeader), pra
              todo PDF do sistema ter a mesma "cara". Antes, o bloco de
              headerLine1-3 ficava empilhado embaixo do título, à esquerda —
              o "invertido" relatado: metade do padrão de referência, do
              lado errado. */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              {identity?.logoUrl ? (
                <img
                  src={identity.logoUrl}
                  alt={`Logo de ${identity.name}`}
                  className="h-12 w-12 shrink-0 rounded-lg object-contain"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-chalkboard text-white">
                  <HiAcademicCap className="h-6 w-6" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs tracking-wide text-slate-soft uppercase">
                  {identity?.name ?? 'Portfólio Pedagógico'}
                </p>
                {identity?.brandLine && (
                  <p className="text-sm font-medium text-slate-dark">{identity.brandLine}</p>
                )}
              </div>
            </div>
            {(identity?.headerLine1 || identity?.headerLine2 || identity?.headerLine3) && (
              <div className="print-muted shrink-0 text-right text-xs text-slate-soft">
                {identity.headerLine1 && <p>{identity.headerLine1}</p>}
                {identity.headerLine2 && <p>{identity.headerLine2}</p>}
                {identity.headerLine3 && <p>{identity.headerLine3}</p>}
              </div>
            )}
          </div>

          <div className="mt-4">
            <h1 className="text-title font-medium text-slate-dark">{title}</h1>
            {subtitle && (
              <p className="print-muted mt-1 text-sm text-slate-mid">{subtitle}</p>
            )}
          </div>

          {facts.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-6 text-sm">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <p className="print-muted text-xs text-slate-soft">{fact.label}</p>
                  <p className="font-medium text-slate-dark">{fact.value}</p>
                </div>
              ))}
            </div>
          )}
        </header>

        {children}

        <footer className="print-block mt-10 border-t border-chalk-dust pt-4">
          <p className="print-muted mb-6 text-xs text-slate-soft">
            Documento emitido em {formatIssuedAt()}.
          </p>
          {signatures.length > 0 && (
            <div className="flex flex-wrap gap-10">
              {signatures.map((signature) => (
                <div key={signature.label} className="min-w-56 flex-1">
                  <div className="h-10 border-b border-slate-soft" />
                  <p className="print-muted mt-1 text-xs text-slate-soft">
                    {signature.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </footer>
      </article>
    </>
  )
}
