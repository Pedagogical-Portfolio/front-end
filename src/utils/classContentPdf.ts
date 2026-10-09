import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import type { ClassContent } from '@/services/classContentService'
import {
  MARGIN_LEFT_MM,
  MARGIN_RIGHT_MM,
  MARGIN_TOP_MM,
  CONTENT_WIDTH_MM,
  HEADER_HEIGHT_MM,
  COLOR_BLACK,
  pdfPageChromeHook,
  type PdfNetworkIdentity,
} from './pdfDocument'

function formatDateOnly(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

// Formato do diário em papel; entrada com mais de um Campo aparece em cada tabela.
export interface ClassContentPdfInput {
  schoolName: string
  network: PdfNetworkIdentity
  classroomName: string
  periodLabel: string
  academicYear: number
  teacherName?: string | null
  contents: ClassContent[]
}

export function buildClassContentPdf(
  input: ClassContentPdfInput,
  logoDataUrl?: string | null,
): jsPDF {
  const { schoolName, network, classroomName, periodLabel, academicYear, teacherName } = input
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const chromeHook = pdfPageChromeHook(doc, network, schoolName, logoDataUrl)

  const identificationRows: [string, string][] = [
    ['ESCOLA', schoolName],
    ['TURMA', classroomName],
    ['PERÍODO', periodLabel],
    ['ANO LETIVO', String(academicYear)],
  ]
  if (teacherName) identificationRows.push(['PROFESSOR(A)', teacherName])

  autoTable(doc, {
    startY: MARGIN_TOP_MM + HEADER_HEIGHT_MM,
    margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
    body: identificationRows,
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
    didDrawPage: chromeHook,
  })
  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8

  // Ordem de primeira aparição (cronológica): não há ordem oficial para esta lista.
  const byField = new Map<string, ClassContent[]>()
  const sortedContents = [...input.contents].sort((a, b) => a.date.localeCompare(b.date))
  for (const content of sortedContents) {
    for (const field of content.experienceFields) {
      const list = byField.get(field) ?? []
      list.push(content)
      byField.set(field, list)
    }
  }

  for (const [field, entries] of byField) {
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
      head: [
        [
          {
            content: `CAMPO DE EXPERIÊNCIAS: ${field.toUpperCase()}`,
            styles: { halign: 'left' as const, fillColor: false as const, fontStyle: 'bold' as const },
          },
        ],
      ],
      body: entries.map((entry) => [`${formatDateOnly(entry.date)} - ${entry.text}`]),
      theme: 'grid',
      // Nunca corta um Campo no meio.
      pageBreak: 'avoid',
      styles: {
        fontSize: 8,
        cellPadding: 2,
        lineColor: COLOR_BLACK,
        lineWidth: 0.2,
        textColor: COLOR_BLACK,
        overflow: 'linebreak',
      },
      columnStyles: { 0: { cellWidth: CONTENT_WIDTH_MM } },
      didDrawPage: chromeHook,
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  }

  return doc
}
