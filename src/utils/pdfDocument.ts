import type { jsPDF } from 'jspdf'

// Cabeçalho/rodapé institucional compartilhado por TODO PDF vetorial
// (jsPDF) do sistema — extraído do relatório oficial da Avaliação BNCC
// (o primeiro a existir) pra Frequência e Conteúdo diário reaproveitarem o
// mesmo desenho, em vez de cada gerador montar o seu. Layout: logo+nome da
// rede à ESQUERDA, endereço/secretaria à DIREITA, linha separadora abaixo
// — mesmo padrão do cabeçalho em components/print/PrintableSheet.tsx
// (que é o equivalente pros PDFs baseados em html2canvas), só que desenhado
// com primitivas do jsPDF em vez de DOM.
//
// PrintableSheet e este módulo NÃO compartilham código de desenho — são
// motores de PDF diferentes (DOM fotografado vs. texto vetorial) — mas
// compartilham o MESMO layout visual de propósito, pra todo PDF do sistema
// ter a mesma "cara" independente de qual motor gerou o arquivo.

export const PAGE_WIDTH_MM = 210
export const PAGE_HEIGHT_MM = 297
export const MARGIN_LEFT_MM = 15
export const MARGIN_RIGHT_MM = 15
export const MARGIN_TOP_MM = 15
export const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_LEFT_MM - MARGIN_RIGHT_MM
// Espaço reservado pro cabeçalho (logo/textos institucionais) em toda
// página — inclusive as que o autoTable cria sozinho ao paginar.
export const HEADER_HEIGHT_MM = 24
export const FOOTER_Y_MM = PAGE_HEIGHT_MM - 12

export const COLOR_BLACK: [number, number, number] = [0, 0, 0]

export interface PdfNetworkIdentity {
  brandLine: string | null
  headerLine1: string | null
  headerLine2: string | null
  headerLine3: string | null
  footerLine: string | null
  hasLogo: boolean
}

export function drawPdfHeader(
  doc: jsPDF,
  identity: PdfNetworkIdentity,
  schoolName: string,
  logoDataUrl?: string | null,
): void {
  const hasInstitutionalIdentity = Boolean(
    identity.brandLine || identity.headerLine1 || identity.headerLine2 || identity.headerLine3,
  )

  doc.setTextColor(...COLOR_BLACK)

  if (!hasInstitutionalIdentity) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(schoolName.toUpperCase(), PAGE_WIDTH_MM / 2, MARGIN_TOP_MM + 4, {
      align: 'center',
    })
  } else {
    let logoWidthMm = 0
    if (identity.hasLogo && logoDataUrl) {
      const logoSizeMm = 14
      try {
        doc.addImage(logoDataUrl, MARGIN_LEFT_MM, MARGIN_TOP_MM, logoSizeMm, logoSizeMm)
        logoWidthMm = logoSizeMm + 3
      } catch {
        // Formato de imagem que o jsPDF não reconhece — segue sem o logo
        // em vez de quebrar a geração do documento inteiro.
      }
    }
    if (identity.brandLine) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.text(identity.brandLine, MARGIN_LEFT_MM + logoWidthMm, MARGIN_TOP_MM + 6)
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    const headerLines = [identity.headerLine1, identity.headerLine2, identity.headerLine3].filter(
      (line): line is string => Boolean(line),
    )
    headerLines.forEach((line, index) => {
      doc.text(line, PAGE_WIDTH_MM - MARGIN_RIGHT_MM, MARGIN_TOP_MM + 3 + index * 4, {
        align: 'right',
      })
    })
  }

  doc.setDrawColor(...COLOR_BLACK)
  doc.line(
    MARGIN_LEFT_MM,
    MARGIN_TOP_MM + HEADER_HEIGHT_MM - 6,
    PAGE_WIDTH_MM - MARGIN_RIGHT_MM,
    MARGIN_TOP_MM + HEADER_HEIGHT_MM - 6,
  )
}

export function drawPdfFooter(doc: jsPDF, identity: PdfNetworkIdentity): void {
  if (!identity.footerLine) return
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(...COLOR_BLACK)
  doc.text(identity.footerLine, PAGE_WIDTH_MM / 2, FOOTER_Y_MM, { align: 'center' })
}

// Único lugar que desenha o cabeçalho/rodapé — inclusive nas páginas que o
// autoTable cria sozinho ao estourar a altura, via este hook (`didDrawPage`).
// Evita desenhar o cabeçalho manualmente ANTES de cada tabela E de novo
// aqui, o que sairia duplicado na primeira página de cada chamada.
export function pdfPageChromeHook(
  doc: jsPDF,
  identity: PdfNetworkIdentity,
  schoolName: string,
  logoDataUrl?: string | null,
) {
  return () => {
    drawPdfHeader(doc, identity, schoolName, logoDataUrl)
    drawPdfFooter(doc, identity)
  }
}
