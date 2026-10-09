import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import type { AttendanceRecord } from '@/services/attendanceService'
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

export interface AnnualAttendanceTerm {
  id: string
  label: string
  // 'YYYY-MM-DD'
  startDate: string
  endDate: string
}

// PDF "Controle de frequência anual" — formato da planilha oficial de
// referência: uma linha por aluno, uma coluna por Etapa (total de faltas
// daquela etapa) + uma coluna final de total anual. Diferente do PDF
// mensal (buildAttendancePdf), este cobre o ano letivo inteiro e classifica
// cada falta na Etapa cuja faixa de datas contém aquele dia — nunca uma
// escolha manual do professor. `terms` é a MESMA fonte que a Avaliação
// BNCC usa (GET /assessments/terms) — nunca uma segunda definição de
// "quando é a 2ª Etapa".
export interface AnnualAttendancePdfInput {
  schoolName: string
  network: PdfNetworkIdentity
  classroomName: string
  academicYear: number
  teacherName?: string | null
  // Em ordem de ordinal (1ª, 2ª, 3ª).
  terms: AnnualAttendanceTerm[]
  students: { id: string; name: string }[]
  records: AttendanceRecord[]
}

// Uma data pode não cair em nenhuma etapa (gap/recesso entre elas, seção
// "Etapa" do pedido) — nesse caso a falta simplesmente não conta pra
// nenhuma coluna, em vez de forçar um encaixe errado.
function findTermForDate(terms: AnnualAttendanceTerm[], date: string): AnnualAttendanceTerm | undefined {
  return terms.find((term) => date >= term.startDate && date <= term.endDate)
}

export function buildAnnualAttendancePdf(
  input: AnnualAttendancePdfInput,
  logoDataUrl?: string | null,
): jsPDF {
  const { schoolName, network, classroomName, academicYear, teacherName, terms, students, records } =
    input
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const chromeHook = pdfPageChromeHook(doc, network, schoolName, logoDataUrl)

  // Faltas por (aluno, etapa) — "F" e "falta justificada" contam igual,
  // mesmo critério do PDF mensal (buildAttendancePdf): só presença não soma.
  const absencesByStudentAndTerm = new Map<string, number>()
  for (const record of records) {
    if (record.presenceStatus === 'present') continue
    const term = findTermForDate(terms, record.date)
    if (!term) continue
    const key = `${record.studentId}:${term.id}`
    absencesByStudentAndTerm.set(key, (absencesByStudentAndTerm.get(key) ?? 0) + 1)
  }

  const identificationRows: [string, string][] = [
    ['ESCOLA', schoolName],
    ['TURMA', classroomName],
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
  const afterIdentificationY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6

  const studentColumnWidthMm = 70
  const remainingWidthMm = CONTENT_WIDTH_MM - studentColumnWidthMm
  const termColumnWidthMm = remainingWidthMm / (terms.length + 1)

  const head = [['Aluno', ...terms.map((term) => term.label), 'Total de faltas anuais']]
  const body = students.map((student) => {
    const perTerm = terms.map(
      (term) => absencesByStudentAndTerm.get(`${student.id}:${term.id}`) ?? 0,
    )
    const total = perTerm.reduce((sum, value) => sum + value, 0)
    return [student.name, ...perTerm.map(String), String(total)]
  })

  const columnStyles: Record<number, { cellWidth: number; halign?: 'left' | 'center' }> = {
    0: { cellWidth: studentColumnWidthMm, halign: 'left' },
  }
  terms.forEach((_, index) => {
    columnStyles[index + 1] = { cellWidth: termColumnWidthMm, halign: 'center' }
  })
  columnStyles[terms.length + 1] = { cellWidth: termColumnWidthMm, halign: 'center' }

  autoTable(doc, {
    startY: afterIdentificationY,
    margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      textColor: COLOR_BLACK,
      halign: 'center',
    },
    headStyles: { fillColor: false, textColor: COLOR_BLACK, fontStyle: 'bold' },
    columnStyles,
    didDrawPage: chromeHook,
  })

  return doc
}
