import { describe, it, expect, vi } from 'vitest'
import { autoTable } from 'jspdf-autotable'
import { buildOfficialReportPdf } from './officialReportPdf'
import type { StudentOfficialReport } from '@/services/assessmentsService'

// Espiona a chamada real ao autoTable (sem substituir a implementação —
// os outros testes deste arquivo dependem do PDF de verdade sendo gerado).
vi.mock('jspdf-autotable', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf-autotable')>()
  return { ...actual, autoTable: vi.fn(actual.autoTable) }
})

// PNG 1x1 transparente válido — usado pra exercitar de verdade o caminho de
// `doc.addImage`, não só o de cabeçalho genérico.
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

  // Regressão de defesa: um valor de imagem inválido (ex.: falha ao buscar
  // o logo) não pode derrubar a geração do documento inteiro — o professor
  // ainda precisa conseguir baixar o relatório sem o brasão.
  it('does not throw when the logo data is invalid, and still produces a document', () => {
    const report = buildReport({
      network: { ...buildReport().network, hasLogo: true, brandLine: 'Rede X' },
    })

    const pdf = buildOfficialReportPdf([report], 'not-a-real-image')

    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })

  // Cada aluno começa em página própria — é o que a tela de seleção em
  // lote depende para gerar um único PDF por turma.
  it('starts each student on their own new page', () => {
    const pdf = buildOfficialReportPdf([
      buildReport({ student: { id: 's-1', name: 'Ana' } }),
      buildReport({ student: { id: 's-2', name: 'Bruno' } }),
    ])

    // Cada aluno tem ao menos 1 página própria; com 2 alunos, o documento
    // nunca pode ter menos de 2 páginas no total.
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2)
  })

  // O texto da ação nunca pode ser reescrito/resumido — é a garantia de
  // fidelidade ao documento oficial (seção 3 do pedido original). Sem
  // `compress`, o jsPDF escreve o texto literal no stream de conteúdo do
  // PDF (operadores Tj/TJ), então a string aparece de verdade nos bytes
  // gerados — dá pra checar isso de fora, não só "não lançou erro".
  it('embeds the verbatim action text into the document, not a paraphrase', () => {
    const pdf = buildOfficialReportPdf([buildReport()])
    const rawContent = pdf.output()

    expect(rawContent).toContain('AGE DE MANEIRA INDEPENDENTE')
    // Nome do aluno não é transformado para caixa alta (só o texto da ação
    // e o cabeçalho são) — mantém o mesmo formato do cadastro.
    expect(rawContent).toContain('Maria Silva')
  })

  // Regressão: a legenda usava um texto resumido e ficava no início, junto
  // da identificação. O documento oficial de verdade (página recebida com
  // o 5º campo) mostra outro texto, mais completo, e no fim, junto das
  // assinaturas — não no início.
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

  // Regressão: só existia um bloco de assinatura no fim (Professor(a) /
  // Direção-Coordenação / Responsável, uma vez só). O documento oficial
  // pede 3 linhas — uma por etapa — cada uma com 2 campos (Professora e
  // Direção/Coordenação), 6 campos de assinatura ao todo.
  it('embeds one signature row per term, not a single block', () => {
    const pdf = buildOfficialReportPdf([buildReport()])
    const rawContent = pdf.output()

    expect(rawContent).toContain('1ª etapa')
    expect(rawContent).toContain('2ª etapa')
    expect(rawContent).toContain('3ª etapa')
    // "Professora" aparece 3 vezes no stream de texto do PDF (uma por
    // etapa) — checar a contagem, não só a presença, prova que não é o
    // bloco único antigo (que só tinha 1 ocorrência de cada rótulo).
    const professoraOccurrences = rawContent.split('Professora').length - 1
    expect(professoraOccurrences).toBe(3)
  })

  // O 5º Campo de Experiência (recebido depois) precisa aparecer no
  // relatório igual aos outros 4 — mesma estrutura, sem tratamento
  // especial.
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

  // Regressão: o título "CAMPO DE EXPERIÊNCIA: ..." era desenhado com
  // `doc.text()` ANTES da chamada ao autoTable da tabela. Isso deixava o
  // `pageBreak: 'avoid'` do autoTable livre pra empurrar só a TABELA pra
  // próxima página quando ela não coubesse — o título, já commitado na
  // página anterior, ficava sozinho, com um vão vazio embaixo (bug
  // reportado com captura de tela). A correção funde título e tabela numa
  // única chamada ao autoTable (título como head[0], colSpan em todas as
  // colunas), então os dois viram um bloco atômico aos olhos do
  // `pageBreak: 'avoid'` — nunca mais podem ficar em páginas diferentes.
  // Este teste prova a estrutura da correção direto na chamada real ao
  // autoTable (espionada no topo do arquivo), não por inferência indireta
  // de contagem de página.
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

    // Linha 0 do head é o título, mesclado (colSpan) em todas as colunas —
    // não um `doc.text()` solto fora da tabela.
    const titleRow = head[0][0]
    expect(titleRow.content).toBe(
      'CAMPO DE EXPERIÊNCIA: O EU, O OUTRO E O NÓS',
    )
    expect(titleRow.colSpan).toBe(1 + buildReport().terms.length)

    // Linha 1 do head são os cabeçalhos de coluna de verdade (AÇÃO + uma
    // etapa por termo) — o título não ocupa a única linha do head sozinho.
    const columnHeaderRow = head[1] as unknown as string[]
    expect(columnHeaderRow[0]).toBe('AÇÃO')

    // `pageBreak: 'avoid'` precisa continuar setado nesta MESMA chamada —
    // é o que garante que título e corpo da tabela nunca se separem.
    expect(options.pageBreak).toBe('avoid')
  })
})
