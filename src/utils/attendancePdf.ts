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

// PDF da grade mensal de Frequência — mesmo formato da ficha de chamada em
// papel (docs/images/frequencia.png): uma linha por aluno, uma coluna por
// dia letivo do mês (só dia letivo — fim de semana/feriado/"sem aula" nunca
// vira coluna, igual ao papel só listar os dias de fato dados), "." pra
// presença e "F" pra falta, e uma coluna de total de faltas no fim.
//
// Adaptações conscientes em relação ao papel de referência: (1) o papel
// numera o aluno ("Nº DO ALUNO") — aqui usa o nome, porque o sistema não
// tem (nem precisa ter) uma numeração própria de aluno; (2) o papel mostra
// várias colunas de MÊS lado a lado dentro da mesma etapa — esta tela é
// por um mês por vez, então o documento cobre um mês só (o mês já
// selecionado em "Mês inteiro"); (3) datas na coluna aparecem só como o
// dia (não a data cheia), já que o mês/ano já estão no bloco de
// identificação — evita colunas estreitas demais pra caber texto rotacionado.
export interface AttendancePdfInput {
  schoolName: string
  network: PdfNetworkIdentity
  classroomName: string
  monthLabel: string
  academicYear: number
  teacherName?: string | null
  // Só os dias letivos de fato (sem fim de semana/feriado/"sem aula"),
  // strings 'YYYY-MM-DD' em ordem cronológica.
  schoolDays: string[]
  students: { id: string; name: string }[]
  records: AttendanceRecord[]
}

export function buildAttendancePdf(
  input: AttendancePdfInput,
  logoDataUrl?: string | null,
): jsPDF {
  const { schoolName, network, classroomName, monthLabel, academicYear, teacherName } = input
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const chromeHook = pdfPageChromeHook(doc, network, schoolName, logoDataUrl)

  const presenceByKey = new Map(
    input.records.map((record) => [`${record.studentId}:${record.date}`, record.presenceStatus]),
  )

  const identificationRows: [string, string][] = [
    ['ESCOLA', schoolName],
    ['TURMA', classroomName],
    ['MÊS', monthLabel],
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

  const studentColumnWidthMm = 45
  const faltasColumnWidthMm = 14
  const dayColumnWidthMm =
    (CONTENT_WIDTH_MM - studentColumnWidthMm - faltasColumnWidthMm) /
    Math.max(input.schoolDays.length, 1)

  const head = [
    [
      'Aluno',
      ...input.schoolDays.map((day) => day.slice(8, 10)),
      'Total de faltas',
    ],
  ]
  const body = input.students.map((student) => {
    let faltas = 0
    const dayCells = input.schoolDays.map((day) => {
      const status = presenceByKey.get(`${student.id}:${day}`)
      if (status === undefined) return ''
      if (status === 'present') return '.'
      faltas += 1
      return 'F'
    })
    return [student.name, ...dayCells, String(faltas)]
  })

  const columnStyles: Record<number, { cellWidth: number; halign?: 'left' | 'center' }> = {
    0: { cellWidth: studentColumnWidthMm, halign: 'left' },
  }
  input.schoolDays.forEach((_, index) => {
    columnStyles[index + 1] = { cellWidth: dayColumnWidthMm, halign: 'center' }
  })
  columnStyles[input.schoolDays.length + 1] = { cellWidth: faltasColumnWidthMm, halign: 'center' }

  autoTable(doc, {
    startY: afterIdentificationY,
    margin: { left: MARGIN_LEFT_MM, right: MARGIN_RIGHT_MM, top: MARGIN_TOP_MM + HEADER_HEIGHT_MM },
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 6.5,
      cellPadding: 1.2,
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
