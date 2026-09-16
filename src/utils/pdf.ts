import { jsPDF } from 'jspdf'
import html2canvas from 'html2canvas'

const A4_WIDTH_MM = 210
const A4_HEIGHT_MM = 297

// Proporção de uma folha A4 retrato — usada pelas telas que montam páginas
// explícitas para o PDF (ver downloadPagesAsPdf).
export const A4_ASPECT_RATIO = A4_HEIGHT_MM / A4_WIDTH_MM

function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'documento'
  )
}

// Fatia UM elemento alto em páginas A4 por altura fixa. Rápido e reaproveita
// o layout da tela, mas pode cortar um bloco de conteúdo entre duas páginas
// — aceitável em ficha/listagem interna, NÃO em documento oficial.
export async function downloadElementAsPdf(
  element: HTMLElement,
  title: string,
): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
  })

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageHeightPx = (A4_HEIGHT_MM * canvas.width) / A4_WIDTH_MM

  const pageCanvas = document.createElement('canvas')
  pageCanvas.width = canvas.width
  const pageContext = pageCanvas.getContext('2d')
  if (!pageContext) return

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
    pdf.addImage(
      pageCanvas.toDataURL('image/jpeg', 0.92),
      'JPEG',
      0,
      0,
      A4_WIDTH_MM,
      (sliceHeightPx * A4_WIDTH_MM) / canvas.width,
    )

    renderedHeightPx += sliceHeightPx
    isFirstPage = false
  }

  pdf.save(`${slugify(title)}.pdf`)
}
