import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { StudentImportModal } from './StudentImportModal'
import * as studentsService from '@/services/studentsService'
import * as classroomsService from '@/services/classroomsService'
import * as academicYearsService from '@/services/academicYearsService'
import type { Classroom } from '@/services/classroomsService'
import type { AcademicYear } from '@/services/academicYearsService'
import { currentSchoolYear } from '@/utils/schoolYear'

vi.mock('@/services/studentsService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/academicYearsService')

function makeClassroom(overrides: Partial<Classroom> = {}): Classroom {
  return {
    id: 'classroom-1',
    name: 'Maternal II',
    academicYearId: 'year-1',
    schoolId: 'school-1',
    dailyLogEnabled: false,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeAcademicYear(overrides: Partial<AcademicYear> = {}): AcademicYear {
  return {
    id: 'year-1',
    schoolId: 'school-1',
    year: currentSchoolYear(),
    startDate: '2026-02-01',
    endDate: '2026-12-15',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderModal(props: Partial<Parameters<typeof StudentImportModal>[0]> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClose = vi.fn()
  const onImported = vi.fn()
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <StudentImportModal isOpen onClose={onClose} onImported={onImported} {...props} />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return { onClose, onImported }
}

async function selectFile() {
  const file = new File(['dummy'], 'alunos.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  await userEvent.upload(screen.getByLabelText('Planilha (.xlsx)'), file)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [makeClassroom()],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [makeAcademicYear()],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('StudentImportModal', () => {
  it('shows the column example before the template can be downloaded', () => {
    renderModal()

    const heading = screen.getByText('Formato da planilha')
    const downloadButton = screen.getByRole('button', { name: 'Baixar modelo' })
    const exampleTable = screen.getByRole('table')

    expect(heading).toBeInTheDocument()
    expect(within(exampleTable).getByText('Nome')).toBeInTheDocument()
    expect(within(exampleTable).getByText('Matrícula')).toBeInTheDocument()
    expect(within(exampleTable).getByText('Maria Silva dos Santos')).toBeInTheDocument()
    expect(within(exampleTable).getByText('2026001')).toBeInTheDocument()
    expect(within(exampleTable).getByText('Data de nascimento')).toBeInTheDocument()
    expect(within(exampleTable).getByText('15/03/2021')).toBeInTheDocument()
    expect(within(exampleTable).getByText('Número de contato')).toBeInTheDocument()
    expect(within(exampleTable).getByText('(31) 98765-4321')).toBeInTheDocument()

    expect(
      heading.compareDocumentPosition(exampleTable) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      exampleTable.compareDocumentPosition(downloadButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('shows the preview and summary after processing, without saving anything', async () => {
    vi.mocked(studentsService.previewStudentImport).mockResolvedValue({
      totalRows: 3,
      validRows: [
        { name: 'Maria Silva', registrationNumber: '2026001' },
        { name: 'João Pedro', registrationNumber: '2026002' },
      ],
      rowErrors: [{ field: 'Linha 4', issue: 'Nome não preenchido.' }],
    })

    renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))

    expect(await screen.findByText('Alunos identificados (2)')).toBeInTheDocument()
    expect(screen.getByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('João Pedro')).toBeInTheDocument()
    expect(screen.getByText('Linha 4: Nome não preenchido.')).toBeInTheDocument()
    expect(studentsService.confirmStudentImport).not.toHaveBeenCalled()
  })

  it('shows each date of birth in the preview, flags a missing one and sends it on confirm', async () => {
    const validRows = [
      { name: 'Maria Silva', registrationNumber: '2026001', dateOfBirth: '2021-03-15' },
      { name: 'João Pedro', registrationNumber: '2026002' },
    ]
    vi.mocked(studentsService.previewStudentImport).mockResolvedValue({
      totalRows: 2,
      validRows,
      rowErrors: [],
    })
    vi.mocked(studentsService.confirmStudentImport).mockResolvedValue({
      imported: 2,
      enrolled: 0,
      classroomId: null,
    })

    renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))
    await screen.findByText('Alunos identificados (2)')

    const previewList = screen.getByRole('list')
    expect(within(previewList).getByText('15/03/2021')).toBeInTheDocument()
    expect(within(previewList).getByText('Sem nascimento')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e salvar' }))

    await waitFor(() => {
      expect(studentsService.confirmStudentImport).toHaveBeenCalled()
    })
    expect(vi.mocked(studentsService.confirmStudentImport).mock.calls[0][0].students).toEqual(
      validRows,
    )
  })

  it('processes a spreadsheet dropped on the file area', async () => {
    vi.mocked(studentsService.previewStudentImport).mockResolvedValue({
      totalRows: 1,
      validRows: [{ name: 'Maria Silva', registrationNumber: '2026001' }],
      rowErrors: [],
    })
    const file = new File(['dummy'], 'alunos.xlsx')

    renderModal()
    fireEvent.drop(screen.getByText(/Arraste o arquivo/).closest('label') as HTMLElement, {
      dataTransfer: { files: [file] },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))

    expect(await screen.findByText('Alunos identificados (1)')).toBeInTheDocument()
    expect(vi.mocked(studentsService.previewStudentImport).mock.calls[0][0]).toBe(file)
  })

  it('keeps confirm disabled until a preview is ready', async () => {
    renderModal()

    expect(screen.getByRole('button', { name: 'Confirmar e salvar' })).toBeDisabled()
  })

  it('confirms the import with the reviewed students and the selected classroom', async () => {
    vi.mocked(studentsService.previewStudentImport).mockResolvedValue({
      totalRows: 1,
      validRows: [{ name: 'Maria Silva', registrationNumber: '2026001' }],
      rowErrors: [],
    })
    vi.mocked(studentsService.confirmStudentImport).mockResolvedValue({
      imported: 1,
      enrolled: 1,
      classroomId: 'classroom-1',
    })

    const { onImported, onClose } = renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))
    await screen.findByText('Alunos identificados (1)')

    await userEvent.selectOptions(
      screen.getByLabelText('Matricular na turma (opcional)'),
      'classroom-1',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e salvar' }))

    await waitFor(() => {
      expect(studentsService.confirmStudentImport).toHaveBeenCalled()
    })
    expect(vi.mocked(studentsService.confirmStudentImport).mock.calls[0][0]).toEqual({
      students: [{ name: 'Maria Silva', registrationNumber: '2026001' }],
      classroomId: 'classroom-1',
    })
    expect(onImported).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('confirms the import creating a new classroom instead of an existing one', async () => {
    vi.mocked(studentsService.previewStudentImport).mockResolvedValue({
      totalRows: 1,
      validRows: [{ name: 'Maria Silva', registrationNumber: '2026001' }],
      rowErrors: [],
    })
    vi.mocked(studentsService.confirmStudentImport).mockResolvedValue({
      imported: 1,
      enrolled: 1,
      classroomId: 'new-classroom-1',
    })

    renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))
    await screen.findByText('Alunos identificados (1)')

    await userEvent.click(screen.getByRole('tab', { name: 'Nova turma' }))
    await userEvent.type(screen.getByLabelText('Nome da turma'), 'Maternal III')
    await userEvent.selectOptions(screen.getByLabelText('Ano letivo'), 'year-1')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e salvar' }))

    await waitFor(() => {
      expect(studentsService.confirmStudentImport).toHaveBeenCalled()
    })
    expect(vi.mocked(studentsService.confirmStudentImport).mock.calls[0][0]).toEqual({
      students: [{ name: 'Maria Silva', registrationNumber: '2026001' }],
      newClassroom: {
        name: 'Maternal III',
        academicYearId: 'year-1',
      },
    })
  })

  it('cancelling after a preview discards everything without confirming', async () => {
    vi.mocked(studentsService.previewStudentImport).mockResolvedValue({
      totalRows: 1,
      validRows: [{ name: 'Maria Silva', registrationNumber: '2026001' }],
      rowErrors: [],
    })

    const { onClose } = renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))
    await screen.findByText('Alunos identificados (1)')

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(onClose).toHaveBeenCalled()
    expect(studentsService.confirmStudentImport).not.toHaveBeenCalled()
  })
})
