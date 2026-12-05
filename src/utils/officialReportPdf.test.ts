import { describe, it, expect, vi } from 'vitest'
import { autoTable } from 'jspdf-autotable'
import { buildOfficialReportPdf } from './officialReportPdf'
import type { StudentOfficialReport } from '@/services/assessmentsService'

// Espiona sem substituir: os outros testes dependem do PDF real.
vi.mock('jspdf-autotable', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf-autotable')>()
  return { ...actual, autoTable: vi.fn(actual.autoTable) }
})

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

function buildReport(overrides: Partial<StudentOfficialReport> = {}): StudentOfficialReport {
  return {
    student: { id: 's-1', name: 'Maria Silva' },
    classroomName: 'Jardim II',
    teacherNames: ['Camila Rodrigues'],
    academicYear: 2026,
    terms: [
      { id: 't-1', ordinal: 1, label: '1ª Etapa', startDate: '', endDate: '' },
      { id: 't-2', ordinal: 2, label: '2ª Etapa', startDate: '', endDate: '' },
      { id: 't-3', ordinal: 3, label: '3ª Etapa', startDate: '', endDate: '' },
    ],
    fields: [
      {
        experienceField: 'O eu, o outro e o nós',
        actions: [
          {
            id: 'a-1',
            experienceField: 'O eu, o outro e o nós',
            text: 'DEMONSTRA EMPATIA PELOS OUTROS, PERCEBENDO QUE AS PESSOAS TÊM DIFERENTES SENTIMENTOS, NECESSIDADES E MANEIRAS DE PENSAR E AGIR.',
            displayOrder: 1,
          },
          {
            id: 'a-2',
            experienceField: 'O eu, o outro e o nós',
            text: 'AGE DE MANEIRA INDEPENDENTE, COM CONFIANÇA EM SUAS CAPACIDADES.',
            displayOrder: 2,
          },
        ],
      },
    ],
    situations: { 'a-1:t-1': 'C', 'a-2:t-1': 'PC' },
    network: {
      brandLine: null,
      headerLine1: null,
      headerLine2: null,
      headerLine3: null,
      footerLine: null,
      hasLogo: false,
    },
    schoolName: 'Colégio Portfólio Pedagógico',
    ...overrides,
  }
}

describe('buildOfficialReportPdf', () => {
  it('builds a document with the generic header when no institutional identity is configured', () => {
    const pdf = buildOfficialReportPdf([buildReport()])
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })

  it('builds a document with the institutional header, including a logo, without throwing', () => {
    const report = buildReport({
      network: {
        brandLine: 'PREFEITURA DE SÃO EXEMPLO',
        headerLine1: 'Prefeitura Municipal de São Exemplo',
        headerLine2: 'Estado de Minas Gerais',
        headerLine3: 'Secretaria Municipal de Educação',
        footerLine: 'Praça Central, 100 - Centro - São Exemplo-MG',
        hasLogo: true,
      },
    })

    expect(() => buildOfficialReportPdf([report], VALID_PNG_DATA_URL)).not.toThrow()
  })

  it('does not throw when the logo data is invalid, and still produces a document', () => {
    const report = buildReport({
      network: { ...buildReport().network, hasLogo: true, brandLine: 'Rede X' },
    })

    const pdf = buildOfficialReportPdf([report], 'not-a-real-image')

    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })

  it('starts each student on their own new page', () => {
    const pdf = buildOfficialReportPdf([
      buildReport({ student: { id: 's-1', name: 'Ana' } }),
      buildReport({ student: { id: 's-2', name: 'Bruno' } }),
    ])

    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2)
  })

  // Sem compress, o jsPDF escreve o texto literal no stream do PDF: dá para conferir nos bytes.
  it('embeds the verbatim action text into the document, not a paraphrase', () => {
    const pdf = buildOfficialReportPdf([buildReport()])
    const rawContent = pdf.output()

    expect(rawContent).toContain('AGE DE MANEIRA INDEPENDENTE')
    expect(rawContent).toContain('Maria Silva')
  })

  it('embeds the official legend text (not the old summarized version)', () => {
    const pdf = buildOfficialReportPdf([buildReport()])
    const rawContent = pdf.output()

    expect(rawContent).toContain(
      'Quando não demonstra domínio da ação sugerida pelo objetivo.',
    )
    expect(rawContent).toContain(
      'Quando demonstra a ação sugerida pelo objetivo, com domínio parcial.',
    )
    expect(rawContent).toContain(
      'Quando demonstra o domínio total da ação sugerida pelo objetivo.',
    )
  })

  it('keeps the official legend unchanged when nothing was marked as "Não avaliado"', () => {
    const rawContent = buildOfficialReportPdf([buildReport()]).output()

    expect(rawContent).not.toContain('a justificativa fica registrada no sistema')
  })

  it('adds a legend row and shows "NA" only for the report that has a "Não avaliado" cell', () => {
    const withNotAssessed = buildReport({
      situations: { 'a-1:t-1': 'C', 'a-2:t-1': 'NA' },
    })

    const rawContent = buildOfficialReportPdf([withNotAssessed]).output()

    expect(rawContent).toContain('Quando o professor optou por não avaliar a ação')
    const legendBefore = buildOfficialReportPdf([buildReport()]).output()
    expect(legendBefore).not.toContain('Quando o professor optou por não avaliar a ação')
  })

  it('draws the "NA" cell in grey italic, apart from C, PC and NC', () => {
    vi.mocked(autoTable).mockClear()
    buildOfficialReportPdf([
      buildReport({ situations: { 'a-1:t-1': 'NA', 'a-2:t-1': 'PC' } }),
    ])

    const fieldTableOptions = vi
      .mocked(autoTable)
      .mock.calls.map(([, options]) => options)
      .find((options) => (options.body as unknown as string[][]).some((row) => row.includes('NA')))
    const styleOf = (raw: string) => {
      const cell = { raw, styles: {} as Record<string, unknown> }
      fieldTableOptions?.didParseCell?.({
        section: 'body',
        column: { index: 1 },
        cell,
      } as never)
      return cell.styles
    }

    expect(styleOf('NA')).toEqual({ textColor: [110, 110, 110], fontStyle: 'italic' })
    expect(styleOf('PC')).toEqual({})
    expect(styleOf('NC')).toEqual({})
  })

  it('embeds one signature row per term, not a single block', () => {
    const pdf = buildOfficialReportPdf([buildReport()])
    const rawContent = pdf.output()

    expect(rawContent).toContain('1ª Etapa')
    expect(rawContent).toContain('2ª Etapa')
    expect(rawContent).toContain('3ª Etapa')
    const professoraOccurrences = rawContent.split('Professora').length - 1
    expect(professoraOccurrences).toBe(3)
  })

  it('names each period by its own label and signs once per bimester in a year divided in bimesters', () => {
    const bimesters = [1, 2, 3, 4].map((ordinal) => ({
      id: `b-${ordinal}`,
      ordinal,
      label: `${ordinal}º Bimestre`,
      startDate: '',
      endDate: '',
    }))
    const pdf = buildOfficialReportPdf([buildReport({ terms: bimesters })])
    const rawContent = pdf.output()

    expect(rawContent).toContain('4º Bimestre')
    expect(rawContent).not.toContain('Etapa')
    const professoraOccurrences = rawContent.split('Professora').length - 1
    expect(professoraOccurrences).toBe(4)
  })

  it('renders a 5th experience field the same way as the other four', () => {
    const report = buildReport()
    report.fields.push({
      experienceField: 'Espaços, tempos, quantidades, relações e transformações',
      actions: [
        {
          id: 'a-3',
          experienceField: 'Espaços, tempos, quantidades, relações e transformações',
          text: 'ESTABELECE RELAÇÕES DE COMPARAÇÃO ENTRE OBJETOS, OBSERVANDO SUAS PROPRIEDADES.',
          displayOrder: 3,
        },
      ],
    })

    const pdf = buildOfficialReportPdf([report])
    const rawContent = pdf.output()

    expect(rawContent).toContain(
      'CAMPO DE EXPERIÊNCIA: ESPAÇOS, TEMPOS, QUANTIDADES, RELAÇÕES E TRANSFORMAÇÕES',
    )
    expect(rawContent).toContain(
      'ESTABELECE RELAÇÕES DE COMPARAÇÃO ENTRE OBJETOS, OBSERVANDO SUAS PROPRIEDADES.',
    )
  })

  // Título e tabela na mesma chamada do autoTable: com pageBreak 'avoid' nunca ficam em páginas diferentes.
  it('keeps the experience field title inside the same autoTable call as its rows (never drawn separately before it)', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildOfficialReportPdf([buildReport()])

    const fieldTableCall = mockedAutoTable.mock.calls.find(([, options]) =>
      Array.isArray(options.head?.[0]) &&
      typeof (options.head[0][0] as { content?: unknown })?.content === 'string' &&
      (options.head[0][0] as { content: string }).content.startsWith('CAMPO DE EXPERIÊNCIA:'),
    )

    expect(fieldTableCall).toBeDefined()
    const [, options] = fieldTableCall!
    const head = options.head as unknown as [{ content: string; colSpan?: number }][]

    const titleRow = head[0][0]
    expect(titleRow.content).toBe(
      'CAMPO DE EXPERIÊNCIA: O EU, O OUTRO E O NÓS',
    )
    expect(titleRow.colSpan).toBe(1 + buildReport().terms.length)

    const columnHeaderRow = head[1] as unknown as string[]
    expect(columnHeaderRow[0]).toBe('AÇÃO')

    expect(options.pageBreak).toBe('avoid')
  })
})
