import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import {
  NOT_ASSESSED_SITUATION,
  reportHasNotAssessed,
  type StudentOfficialReport,
} from '@/services/assessmentsService'
import {
  PAGE_HEIGHT_MM,
  MARGIN_LEFT_MM,
  MARGIN_RIGHT_MM,
  MARGIN_TOP_MM,
  CONTENT_WIDTH_MM,
  HEADER_HEIGHT_MM,
  COLOR_BLACK,
  pdfPageChromeHook,
} from './pdfDocument'

// Texto vetorial (jsPDF + autoTable) em vez de html2canvas, que sobrepunha linhas no PDF; custo aceito: fonte Helvetica.

// Mesmos valores dos tokens --color-official-*: o jsPDF não lê CSS.
const COLOR_ACTION_HEADER: [number, number, number] = [255, 230, 0]
const COLOR_TERM_HEADERS: [number, number, number][] = [
  [146, 205, 220],
  [169, 209, 142],
  [255, 230, 153],
]

// Ordem e texto exatos do documento (NC, PC, C), diferente da ordem dos botões na tela.
const OFFICIAL_LEGEND_ROWS: [string, string][] = [
  ['NC — Não Consolidado', 'Quando não demonstra domínio da ação sugerida pelo objetivo.'],
  [
    'PC — Parcialmente Consolidado',
    'Quando demonstra a ação sugerida pelo objetivo, com domínio parcial.',
  ],
  ['C — Consolidado', 'Quando demonstra o domínio total da ação sugerida pelo objetivo.'],
]

// Linha extra, só nos relatórios que têm "Não avaliado": os demais saem idênticos ao modelo.
const NOT_ASSESSED_LEGEND_ROW: [string, string] = [
  'NA — Não avaliado',
  'Quando o professor optou por não avaliar a ação; a justificativa fica registrada no sistema.',
]

const COLOR_NOT_ASSESSED: [number, number, number] = [110, 110, 110]

function pageChromeHook(doc: jsPDF, report: StudentOfficialReport, logoDataUrl?: string | null) {
  return pdfPageChromeHook(doc, report.network, report.schoolName, logoDataUrl)
}

function drawIdentification(
  doc: jsPDF,
  report: StudentOfficialReport,
  logoDataUrl: string | null | undefined,
  startY: number,
): number {
  const rows: [string, string][] = [
    ['ESCOLA', report.schoolName],
    ['ALUNO(A)', report.student.name],
    ['TURMA', report.classroomName ?? '—'],
    ['PROFESSOR(A)', report.teacherNames.join(', ') || '—'],
    ['ANO LETIVO', String(report.academicYear)],
  ]

  autoTable(doc, {
    startY,
    margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      textColor: COLOR_BLACK,
    },
    columnStyles: {
      0: { cellWidth: 35, fontStyle: 'bold' },
      1: { cellWidth: CONTENT_WIDTH_MM - 35 },
    },
    pageBreak: 'avoid',
    didDrawPage: pageChromeHook(doc, report, logoDataUrl),
  })

  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
}

// Legenda e assinaturas juntas no fim, como no documento real.
function drawLegendAndSignatures(
  doc: jsPDF,
  report: StudentOfficialReport,
  logoDataUrl: string | null | undefined,
  startY: number,
): void {
  autoTable(doc, {
    startY,
    margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
    head: [['Legenda', 'Descrição da avaliação']],
    body: reportHasNotAssessed(report)
      ? [...OFFICIAL_LEGEND_ROWS, NOT_ASSESSED_LEGEND_ROW]
      : OFFICIAL_LEGEND_ROWS,
    theme: 'grid',
    styles: {
      fontSize: 7,
      cellPadding: 2,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      textColor: COLOR_BLACK,
    },
    headStyles: { fillColor: false, textColor: COLOR_BLACK, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold' },
      1: { cellWidth: CONTENT_WIDTH_MM - 55 },
    },
    pageBreak: 'avoid',
    didDrawPage: pageChromeHook(doc, report, logoDataUrl),
  })

  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('Assinaturas:', MARGIN_LEFT_MM, y)
  y += 7

  // Uma linha por etapa com Professora e Direção/Coordenação (6 assinaturas).
  const columnWidthMm = CONTENT_WIDTH_MM / 2
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setDrawColor(...COLOR_BLACK)
  for (const term of report.terms) {
    doc.text(`${term.ordinal}ª etapa`, MARGIN_LEFT_MM, y)
    y += 5
    const lineY = y
    doc.line(MARGIN_LEFT_MM + 4, lineY, MARGIN_LEFT_MM + columnWidthMm - 4, lineY)
    doc.line(
      MARGIN_LEFT_MM + columnWidthMm + 4,
      lineY,
      MARGIN_LEFT_MM + columnWidthMm * 2 - 4,
      lineY,
    )
    doc.text('Professora', MARGIN_LEFT_MM + columnWidthMm / 2, lineY + 4, {
      align: 'center',
    })
    doc.text(
      'Direção/Coordenação',
      MARGIN_LEFT_MM + columnWidthMm + columnWidthMm / 2,
      lineY + 4,
      { align: 'center' },
    )
    y += 14
  }
}

function drawExperienceField(
  doc: jsPDF,
  report: StudentOfficialReport,
  field: StudentOfficialReport['fields'][number],
  logoDataUrl: string | null | undefined,
  startY: number,
): number {
  const termColumnWidthMm = 16
  const actionColumnWidthMm = CONTENT_WIDTH_MM - termColumnWidthMm * report.terms.length
  const columnCount = 1 + report.terms.length

  // O título vira a primeira linha da tabela: título e linhas são um bloco só para o pageBreak.
  const head = [
    [
      {
        content: `CAMPO DE EXPERIÊNCIA: ${field.experienceField.toUpperCase()}`,
        colSpan: columnCount,
        styles: { halign: 'left' as const, fillColor: false as const, fontStyle: 'bold' as const },
      },
    ],
    ['AÇÃO', ...report.terms.map((term) => term.label)],
  ]
  const body = field.actions.map((action) => [
    action.text.toUpperCase(),
    ...report.terms.map((term) => report.situations[`${action.id}:${term.id}`] ?? ''),
  ])

  const columnStyles: Record<number, { cellWidth: number; halign?: 'left' | 'center' }> = {
    0: { cellWidth: actionColumnWidthMm, halign: 'left' },
  }
  report.terms.forEach((_, index) => {
    columnStyles[index + 1] = { cellWidth: termColumnWidthMm, halign: 'center' }
  })

  autoTable(doc, {
    startY,
    margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
    head,
    body,
    theme: 'grid',
    // Nunca corta um Campo de Experiência no meio.
    pageBreak: 'avoid',
    styles: {
      fontSize: 7,
      cellPadding: 2.2,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      textColor: COLOR_BLACK,
      valign: 'middle',
      overflow: 'linebreak',
    },
    columnStyles,
    didParseCell: (data) => {
      // Cinza e itálico: "Não avaliado" é uma decisão, não um grau, e não pode se confundir com C, PC ou NC.
      if (data.section === 'body' && data.column.index > 0 && data.cell.raw === NOT_ASSESSED_SITUATION) {
        data.cell.styles.textColor = COLOR_NOT_ASSESSED
        data.cell.styles.fontStyle = 'italic'
      }
      if (data.section !== 'head') return
      // Linha 0 do head é o título; só a linha 1 recebe as cores por coluna.
      if (data.row.index !== 1) return
      data.cell.styles.fillColor =
        data.column.index === 0 ? COLOR_ACTION_HEADER : (COLOR_TERM_HEADERS[data.column.index - 1] ?? COLOR_TERM_HEADERS[2])
      data.cell.styles.textColor = COLOR_BLACK
      data.cell.styles.halign = 'center'
      data.cell.styles.fontStyle = 'bold'
    },
    didDrawPage: pageChromeHook(doc, report, logoDataUrl),
  })

  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
}

export function buildOfficialReportPdf(
  reports: StudentOfficialReport[],
  logoDataUrl?: string | null,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  reports.forEach((report, index) => {
    if (index > 0) doc.addPage()

    let y = drawIdentification(doc, report, logoDataUrl, MARGIN_TOP_MM + HEADER_HEIGHT_MM)

    // Sem checagem manual de espaço: o pageBreak do autoTable decide (a estimativa manual deixava título órfão).
    for (const field of report.fields) {
      y = drawExperienceField(doc, report, field, logoDataUrl, y)
    }

    // Estimativa generosa para legenda + 3 linhas de assinatura.
    const legendAndSignaturesMinimumMm = 25 + report.terms.length * 16
    if (y + legendAndSignaturesMinimumMm > PAGE_HEIGHT_MM - 25) {
      doc.addPage()
      pageChromeHook(doc, report, logoDataUrl)()
      y = MARGIN_TOP_MM + HEADER_HEIGHT_MM
    }
    drawLegendAndSignatures(doc, report, logoDataUrl, y)
  })

  return doc
}
