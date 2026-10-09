import { describe, it, expect, vi } from 'vitest'
import { autoTable } from 'jspdf-autotable'
import { buildClassContentPdf, type ClassContentPdfInput } from './classContentPdf'
import type { ClassContent } from '@/services/classContentService'

vi.mock('jspdf-autotable', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf-autotable')>()
  return { ...actual, autoTable: vi.fn(actual.autoTable) }
})

function buildContent(overrides: Partial<ClassContent> = {}): ClassContent {
  return {
    id: 'content-1',
    schoolId: 'school-1',
    classroomId: 'c-1',
    date: '2026-06-02',
    text: 'Rodinha de conversa',
    experienceFields: ['O eu, o outro e o nós'],
    highlightedStudentIds: [],
    recordedById: 't-1',
    status: 'active',
    createdAt: '2026-06-02T00:00:00.000Z',
    ...overrides,
  }
}

function baseInput(overrides: Partial<ClassContentPdfInput> = {}): ClassContentPdfInput {
  return {
    schoolName: 'Colégio Portfólio Pedagógico',
    network: {
      brandLine: null,
      headerLine1: null,
      headerLine2: null,
      headerLine3: null,
      footerLine: null,
      hasLogo: false,
    },
    classroomName: 'Jardim II',
    periodLabel: '01/06 a 07/06',
    academicYear: 2026,
    teacherName: 'Camila Rodrigues',
    contents: [],
    ...overrides,
  }
}

describe('buildClassContentPdf', () => {
  it('builds a document without throwing, embedding turma and professor', () => {
    const pdf = buildClassContentPdf(baseInput())
    const raw = pdf.output()

    expect(raw).toContain('Jardim II')
    expect(raw).toContain('Camila Rodrigues')
  })

  // Uma tabela por Campo de Experiência, título "CAMPO DE EXPERIÊNCIAS: ..."
  // e as linhas em ordem cronológica "DD/MM/AAAA - texto" — mesmo formato
  // do diário em papel (docs/images/conteudos-trabalhados.png).
  it('groups entries by experience field with a chronological "date - text" list', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildClassContentPdf(
      baseInput({
        contents: [
          buildContent({
            id: 'c-2',
            date: '2026-06-03',
            text: 'Pintura com guache',
            experienceFields: ['Traços, sons, cores e formas'],
          }),
          buildContent({
            id: 'c-1',
            date: '2026-06-01',
            text: 'Rodinha de conversa',
            experienceFields: ['O eu, o outro e o nós'],
          }),
        ],
      }),
    )

    const fieldCall = mockedAutoTable.mock.calls.find(([, options]) => {
      const head = options.head as unknown as { content?: string }[][] | undefined
      return head?.[0]?.[0]?.content === 'CAMPO DE EXPERIÊNCIAS: O EU, O OUTRO E O NÓS'
    })
    expect(fieldCall).toBeDefined()
    const [, options] = fieldCall!
    const body = options.body as unknown as string[][]
    expect(body).toEqual([['01/06/2026 - Rodinha de conversa']])
    expect(options.pageBreak).toBe('avoid')
  })

  // Uma entrada com mais de um Campo aparece em cada tabela correspondente
  // — não é duplicação de dado, é a mesma atividade trabalhando duas
  // frentes no mesmo dia.
  it('lists an entry under every experience field it marks, not just the first', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildClassContentPdf(
      baseInput({
        contents: [
          buildContent({
            id: 'c-1',
            date: '2026-06-01',
            text: 'Contação de história e desenho',
            experienceFields: ['Escuta, fala, pensamento e imaginação', 'Traços, sons, cores e formas'],
          }),
        ],
      }),
    )

    const fieldTitles = mockedAutoTable.mock.calls
      .map(([, options]) => {
        const head = options.head as unknown as { content?: string }[][] | undefined
        return head?.[0]?.[0]?.content
      })
      .filter((title): title is string => Boolean(title))

    expect(fieldTitles).toContain(
      'CAMPO DE EXPERIÊNCIAS: ESCUTA, FALA, PENSAMENTO E IMAGINAÇÃO',
    )
    expect(fieldTitles).toContain('CAMPO DE EXPERIÊNCIAS: TRAÇOS, SONS, CORES E FORMAS')
  })
})
