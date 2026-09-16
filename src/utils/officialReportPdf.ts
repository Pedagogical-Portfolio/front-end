import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import type { StudentOfficialReport } from '@/services/assessmentsService'

// Gera o relatório oficial desenhando texto vetorial de verdade (jsPDF +
// jspdf-autotable), em vez de fotografar o HTML com html2canvas.
//
// html2canvas reimplementa layout de texto por conta própria pra pintar num
// <canvas>, e tem limitações conhecidas e confirmadas aqui na prática — a
// pré-visualização em tela sempre saiu perfeita (é o navegador renderizando
// de verdade), mas o PDF baixado saía com texto de uma linha sobrepondo a
// linha seguinte, mesmo depois de duas rodadas de ajuste de CSS
// (table-fixed, depois text-justify). autoTable desenha células com quebra
// de linha (`splitTextToSize` internamente) e paginação (`pageBreak:
// 'avoid'`) como parte do próprio motor de PDF — elimina a classe inteira
// desse problema por construção, não por tentativa e erro de CSS.
//
// Custo aceito: fonte é a padrão do jsPDF (Helvetica), não a Inter usada no
// resto do app — embutir uma fonte customizada no jsPDF exige converter o
// arquivo .ttf pro formato dele, o que não valia o esforço frente ao
// ganho de corrigir a sobreposição de texto de vez.

const PAGE_WIDTH_MM = 210
const PAGE_HEIGHT_MM = 297
const MARGIN_LEFT_MM = 15
const MARGIN_RIGHT_MM = 15
const MARGIN_TOP_MM = 15
const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_LEFT_MM - MARGIN_RIGHT_MM
// Espaço reservado pro cabeçalho (logo/textos institucionais) em toda
// página — inclusive as que o autoTable cria sozinho ao paginar.
const HEADER_HEIGHT_MM = 24
const FOOTER_Y_MM = PAGE_HEIGHT_MM - 12

// Cores extraídas do documento oficial de referência — mesmos valores dos
// tokens `--color-official-*` do index.css, usados na pré-visualização em
// tela. Duplicados aqui porque o jsPDF não lê CSS, só RGB/hex.
const COLOR_ACTION_HEADER: [number, number, number] = [255, 230, 0]
const COLOR_TERM_HEADERS: [number, number, number][] = [
  [146, 205, 220],
  [169, 209, 142],
  [255, 230, 153],
]
const COLOR_BLACK: [number, number, number] = [0, 0, 0]

// Ordem e texto exatos do documento oficial (página recebida com o 5º
// campo) — NC, PC, C nessa ordem. Fica local, não junto do enum de
// situações do app: aquele governa também a ordem dos botões da tela de
// preenchimento (C, PC, NC) — reordenar ali só porque a legenda do papel é
// diferente mudaria botões que não têm nada a ver com este documento.
const OFFICIAL_LEGEND_ROWS: [string, string][] = [
  ['NC — Não Consolidado', 'Quando não demonstra domínio da ação sugerida pelo objetivo.'],
  [
    'PC — Parcialmente Consolidado',
    'Quando demonstra a ação sugerida pelo objetivo, com domínio parcial.',
  ],
  ['C — Consolidado', 'Quando demonstra o domínio total da ação sugerida pelo objetivo.'],
]

function drawHeader(
  doc: jsPDF,
  report: StudentOfficialReport,
  logoDataUrl?: string | null,
): void {
  const { network } = report
  const hasInstitutionalIdentity = Boolean(
    network.brandLine || network.headerLine1 || network.headerLine2 || network.headerLine3,
  )

  doc.setTextColor(...COLOR_BLACK)

  if (!hasInstitutionalIdentity) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(report.schoolName.toUpperCase(), PAGE_WIDTH_MM / 2, MARGIN_TOP_MM + 4, {
      align: 'center',
    })
  } else {
    let logoWidthMm = 0
    if (network.hasLogo && logoDataUrl) {
      const logoSizeMm = 14
      try {
        doc.addImage(logoDataUrl, MARGIN_LEFT_MM, MARGIN_TOP_MM, logoSizeMm, logoSizeMm)
        logoWidthMm = logoSizeMm + 3
      } catch {
        // Formato de imagem que o jsPDF não reconhece — segue sem o logo
        // em vez de quebrar a geração do documento inteiro.
      }
    }
    if (network.brandLine) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.text(network.brandLine, MARGIN_LEFT_MM + logoWidthMm, MARGIN_TOP_MM + 6)
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    const headerLines = [network.headerLine1, network.headerLine2, network.headerLine3].filter(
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

function drawFooter(doc: jsPDF, report: StudentOfficialReport): void {
  if (!report.network.footerLine) return
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(...COLOR_BLACK)
  doc.text(report.network.footerLine, PAGE_WIDTH_MM / 2, FOOTER_Y_MM, { align: 'center' })
}

// Único lugar que desenha o cabeçalho/rodapé — inclusive nas páginas que o
// autoTable cria sozinho ao estourar a altura, via este hook. Evita
// desenhar o cabeçalho manualmente ANTES de cada tabela E de novo aqui,
// o que sairia duplicado na primeira página de cada chamada.
function pageChromeHook(doc: jsPDF, report: StudentOfficialReport, logoDataUrl?: string | null) {
  return () => {
    drawHeader(doc, report, logoDataUrl)
    drawFooter(doc, report)
  }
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
      // Mais respiro nas células — o documento estava denso demais pra
      // leitura confortável, principalmente impresso.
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

  // +8 (não +4): respiro entre o fim de um bloco e o título do próximo —
  // era o segundo ponto de "densidade" apontado.
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
}

// Legenda + assinaturas, sempre juntas no fim do documento — é onde elas
// aparecem no papel de verdade (depois da última tabela de campo de
// experiência), confirmado na página recebida com o 5º campo. Não é a
// mesma posição que a versão anterior usava (junto da identificação, no
// início) — corrigido a pedido do usuário.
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
    body: OFFICIAL_LEGEND_ROWS,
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

  // Uma linha por etapa (1ª/2ª/3ª), cada uma com dois campos: Professora e
  // Direção/Coordenação — 6 campos de assinatura ao todo, não um par único.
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
    // +14 (não +10): mais respiro entre uma etapa e a próxima.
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

  // O título "CAMPO DE EXPERIÊNCIA: ..." vira a PRIMEIRA LINHA da própria
  // tabela (mesclada nas colunas), não mais desenhado à mão antes dela.
  // Antes, o `pageBreak: 'avoid'` só protegia a tabela — se ela não coubesse
  // na página, ia inteira pra próxima, mas o título (já desenhado à parte)
  // ficava sozinho pra trás. Como parte da tabela, título e linhas viram UM
  // bloco só aos olhos do autoTable: ou cabem juntos, ou vão juntos pra
  // página seguinte — nunca mais um título órfão.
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
    // Nunca corta um Campo de Experiência no meio: se o título + cabeçalho
    // + corpo não couberem no restante da página atual, tudo vai junto pra
    // próxima — nunca uma ação de um lado da quebra e o resto do outro.
    pageBreak: 'avoid',
    styles: {
      fontSize: 7,
      // Mais respiro nas células — texto quase encostava na borda antes.
      cellPadding: 2.2,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      textColor: COLOR_BLACK,
      valign: 'middle',
      overflow: 'linebreak',
    },
    columnStyles,
    didParseCell: (data) => {
      if (data.section !== 'head') return
      // Linha 0 do head é o título (já estilizado inline, acima) — só a
      // linha 1 (AÇÃO / 1ª Etapa / 2ª Etapa / 3ª Etapa) recebe as cores
      // por coluna.
      if (data.row.index !== 1) return
      data.cell.styles.fillColor =
        data.column.index === 0 ? COLOR_ACTION_HEADER : (COLOR_TERM_HEADERS[data.column.index - 1] ?? COLOR_TERM_HEADERS[2])
      data.cell.styles.textColor = COLOR_BLACK
      data.cell.styles.halign = 'center'
      data.cell.styles.fontStyle = 'bold'
    },
    didDrawPage: pageChromeHook(doc, report, logoDataUrl),
  })

  // +8 (não +4): respiro entre o fim da tabela e o próximo bloco (título
  // seguinte, ou legenda/assinaturas).
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
}

// Um ou vários alunos no mesmo documento — cada um começa numa página nova,
// exatamente o comportamento que a tela "Relatórios oficiais" (seleção em
// lote) precisa.
export function buildOfficialReportPdf(
  reports: StudentOfficialReport[],
  logoDataUrl?: string | null,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  reports.forEach((report, index) => {
    if (index > 0) doc.addPage()

    let y = drawIdentification(doc, report, logoDataUrl, MARGIN_TOP_MM + HEADER_HEIGHT_MM)

    // Sem checagem manual de espaço aqui: o título de cada campo agora é a
    // primeira linha da própria tabela (ver drawExperienceField), então o
    // `pageBreak: 'avoid'` do autoTable já decide sozinho — corretamente —
    // se título+tabela cabem juntos na página atual ou vão juntos pra
    // próxima. A estimativa manual que existia aqui antes era exatamente a
    // causa do título ficar órfão: ela decidia ANTES de saber se a tabela
    // de verdade caberia.
    for (const field of report.fields) {
      y = drawExperienceField(doc, report, field, logoDataUrl, y)
    }

    // Legenda + as 3 linhas de assinatura (etapa × Professora/Direção)
    // precisam de bem mais espaço que o antigo bloco único — estimativa
    // generosa pra não começar e faltar espaço no meio. Margem inferior
    // (25mm, não mais 20mm) maior também: mais respiro antes do rodapé.
    const legendAndSignaturesMinimumMm = 25 + report.terms.length * 16
    if (y + legendAndSignaturesMinimumMm > PAGE_HEIGHT_MM - 25) {
      doc.addPage()
      drawHeader(doc, report, logoDataUrl)
      drawFooter(doc, report)
      y = MARGIN_TOP_MM + HEADER_HEIGHT_MM
    }
    drawLegendAndSignatures(doc, report, logoDataUrl, y)
  })

  return doc
}
