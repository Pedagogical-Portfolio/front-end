import { describe, it, expect, vi } from 'vitest'
import { autoTable } from 'jspdf-autotable'
import { buildAttendancePdf, type AttendancePdfInput } from './attendancePdf'
import type { AttendanceRecord } from '@/services/attendanceService'

// Espiona a chamada real ao autoTable (sem substituir a implementação),
// mesmo padrão de officialReportPdf.test.ts.
vi.mock('jspdf-autotable', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf-autotable')>()
  return { ...actual, autoTable: vi.fn(actual.autoTable) }
})

function buildRecord(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  return {
    id: 'r-1',
    schoolId: 'school-1',
    classroomId: 'c-1',
    studentId: 's-1',
    date: '2026-06-01',
    presenceStatus: 'present',
    justification: null,
    confirmedAt: null,
    recordedById: 't-1',
    status: 'active',
    createdAt: '2026-06-01T00:00:00.000Z',
    ...overrides,
  }
}

function baseInput(overrides: Partial<AttendancePdfInput> = {}): AttendancePdfInput {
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
    monthLabel: 'junho de 2026',
    academicYear: 2026,
    teacherName: 'Camila Rodrigues',
    schoolDays: ['2026-06-01', '2026-06-02', '2026-06-03'],
    students: [
      { id: 's-1', name: 'Ana' },
      { id: 's-2', name: 'Bruno' },
    ],
    records: [],
    ...overrides,
  }
}

describe('buildAttendancePdf', () => {
  it('builds a document without throwing, embedding turma and professor', () => {
    const pdf = buildAttendancePdf(baseInput())
    const raw = pdf.output()

    expect(raw).toContain('Jardim II')
    expect(raw).toContain('Camila Rodrigues')
  })

  // "." pra presença, "F" pra falta, célula em branco pra dia sem chamada
  // salva (nunca inventa um valor) — mesmo vocabulário do papel de
  // referência (docs/images/frequencia.png).
  it('marks presence as ".", falta as "F", and leaves days without a saved record blank', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildAttendancePdf(
      baseInput({
        records: [
          buildRecord({ studentId: 's-1', date: '2026-06-01', presenceStatus: 'present' }),
          buildRecord({ studentId: 's-1', date: '2026-06-02', presenceStatus: 'absent_justified' }),
          // Ana não tem registro em 2026-06-03; Bruno não tem nenhum registro.
        ],
      }),
    )

    const gridCall = mockedAutoTable.mock.calls.find(
      ([, options]) =>
        Array.isArray(options.body) &&
        (options.body as unknown as string[][]).some((row) => row[0] === 'Ana'),
    )
    expect(gridCall).toBeDefined()
    const [, options] = gridCall!
    const body = options.body as unknown as string[][]

    expect(body.find((row) => row[0] === 'Ana')).toEqual(['Ana', '.', 'F', '', '1'])
    expect(body.find((row) => row[0] === 'Bruno')).toEqual(['Bruno', '', '', '', '0'])
  })

  it('only creates day columns for the school days actually passed in', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildAttendancePdf(baseInput({ schoolDays: ['2026-06-01', '2026-06-05'] }))

    const gridCall = mockedAutoTable.mock.calls.find(
      ([, options]) =>
        Array.isArray(options.head) &&
        (options.head as unknown as string[][])[0]?.[0] === 'Aluno',
    )
    expect(gridCall).toBeDefined()
    const [, options] = gridCall!
    const head = options.head as unknown as string[][]

    expect(head[0]).toEqual(['Aluno', '01', '05', 'Total de faltas'])
  })
})
