import { describe, it, expect, vi } from 'vitest'
import { autoTable } from 'jspdf-autotable'
import { buildAnnualAttendancePdf, type AnnualAttendancePdfInput } from './annualAttendancePdf'
import type { AttendanceRecord } from '@/services/attendanceService'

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

function baseInput(overrides: Partial<AnnualAttendancePdfInput> = {}): AnnualAttendancePdfInput {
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
    academicYear: 2026,
    teacherName: 'Camila Rodrigues',
    terms: [
      { id: 'term-1', label: '1ª Etapa', startDate: '2026-02-01', endDate: '2026-05-01' },
      { id: 'term-2', label: '2ª Etapa', startDate: '2026-05-01', endDate: '2026-09-01' },
      { id: 'term-3', label: '3ª Etapa', startDate: '2026-09-01', endDate: '2026-12-15' },
    ],
    students: [
      { id: 's-1', name: 'Ana' },
      { id: 's-2', name: 'Bruno' },
    ],
    records: [],
    ...overrides,
  }
}

describe('buildAnnualAttendancePdf', () => {
  it('builds a document without throwing, embedding turma and professor', () => {
    const pdf = buildAnnualAttendancePdf(baseInput())
    const raw = pdf.output()

    expect(raw).toContain('Jardim II')
    expect(raw).toContain('Camila Rodrigues')
  })

  it('classifies each absence into the etapa whose date range contains it, and sums the annual total', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildAnnualAttendancePdf(
      baseInput({
        records: [
          // 1ª Etapa (até 05-01): 2 faltas de Ana.
          buildRecord({ studentId: 's-1', date: '2026-02-10', presenceStatus: 'absent' }),
          buildRecord({ studentId: 's-1', date: '2026-03-10', presenceStatus: 'absent_justified' }),
          // 2ª Etapa (05-01 a 09-01): 1 falta de Ana.
          buildRecord({ studentId: 's-1', date: '2026-06-01', presenceStatus: 'absent' }),
          // Presença não conta.
          buildRecord({ studentId: 's-1', date: '2026-06-02', presenceStatus: 'present' }),
          // Bruno sem nenhuma falta.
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

    expect(body.find((row) => row[0] === 'Ana')).toEqual(['Ana', '2', '1', '0', '3'])
    expect(body.find((row) => row[0] === 'Bruno')).toEqual(['Bruno', '0', '0', '0', '0'])
  })

  it('does not count an absence that falls in a gap between two etapas', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildAnnualAttendancePdf(
      baseInput({
        terms: [
          { id: 'term-1', label: '1ª Etapa', startDate: '2026-02-01', endDate: '2026-04-01' },
          { id: 'term-2', label: '2ª Etapa', startDate: '2026-04-15', endDate: '2026-09-01' },
          { id: 'term-3', label: '3ª Etapa', startDate: '2026-09-01', endDate: '2026-12-15' },
        ],
        records: [
          // Cai no recesso entre a 1ª e a 2ª etapa (04-01 a 04-15).
          buildRecord({ studentId: 's-1', date: '2026-04-08', presenceStatus: 'absent' }),
        ],
      }),
    )

    const gridCall = mockedAutoTable.mock.calls.find(
      ([, options]) =>
        Array.isArray(options.body) &&
        (options.body as unknown as string[][]).some((row) => row[0] === 'Ana'),
    )
    const [, options] = gridCall!
    const body = options.body as unknown as string[][]

    expect(body.find((row) => row[0] === 'Ana')).toEqual(['Ana', '0', '0', '0', '0'])
  })

  it('uses each term label as a column header', () => {
    const mockedAutoTable = vi.mocked(autoTable)
    mockedAutoTable.mockClear()

    buildAnnualAttendancePdf(baseInput())

    const gridCall = mockedAutoTable.mock.calls.find(
      ([, options]) =>
        Array.isArray(options.head) &&
        (options.head as unknown as string[][])[0]?.[0] === 'Aluno',
    )
    expect(gridCall).toBeDefined()
    const [, options] = gridCall!
    const head = options.head as unknown as string[][]

    expect(head[0]).toEqual(['Aluno', '1ª Etapa', '2ª Etapa', '3ª Etapa', 'Total de faltas anuais'])
  })
})
