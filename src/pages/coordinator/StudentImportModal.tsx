import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { HiOutlineArrowDownTray, HiOutlineArrowUpTray } from 'react-icons/hi2'
import { Button, FileDropzone, Input, Modal, Select, Spinner, Tabs } from '@/components/ui'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  previewStudentImport,
  confirmStudentImport,
  downloadStudentImportTemplate,
  type StudentImportPreview,
} from '@/services/studentsService'
import { listClassrooms } from '@/services/classroomsService'
import { listAcademicYears } from '@/services/academicYearsService'
import { currentSchoolYear } from '@/utils/schoolYear'
import { formatDateOfBirth } from '@/utils/format'

const LOOKUP_SIZE = 100

export interface StudentImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImported: () => void
}

type ClassroomMode = 'existing' | 'new'

const CLASSROOM_TABS = [
  { key: 'existing', label: 'Turma existente' },
  { key: 'new', label: 'Nova turma' },
]

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

export function StudentImportModal({ isOpen, onClose, onImported }: StudentImportModalProps) {
  const { showToast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [classroomMode, setClassroomMode] = useState<ClassroomMode>('existing')
  const [classroomId, setClassroomId] = useState('')
  const [newClassroomName, setNewClassroomName] = useState('')
  const [newClassroomYearId, setNewClassroomYearId] = useState('')

  const previewMutation = useMutation({ mutationFn: previewStudentImport })
  const confirmMutation = useMutation({
    mutationFn: confirmStudentImport,
    onSuccess: (result) => {
      showToast({
        message:
          result.enrolled > 0
            ? `${result.imported} aluno(s) importado(s) e matriculado(s).`
            : `${result.imported} aluno(s) importado(s).`,
        variant: 'success',
      })
      onImported()
      onClose()
    },
  })
  const preview: StudentImportPreview | undefined = previewMutation.data

  useEffect(() => {
    if (!isOpen) return
    setFile(null)
    setClassroomMode('existing')
    setClassroomId('')
    setNewClassroomName('')
    setNewClassroomYearId('')
    previewMutation.reset()
    confirmMutation.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE, status: 'active' }),
    enabled: isOpen,
  })
  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'all'],
    queryFn: () => listAcademicYears({ pageSize: LOOKUP_SIZE }),
    enabled: isOpen && classroomMode === 'new',
  })

  const newClassroomValid = newClassroomName.trim() !== '' && newClassroomYearId !== ''
  const canConfirm =
    Boolean(preview) &&
    (preview?.validRows.length ?? 0) > 0 &&
    (classroomMode === 'existing' || newClassroomValid)

  function handleConfirm() {
    if (!preview) return
    confirmMutation.mutate({
      students: preview.validRows,
      ...(classroomMode === 'existing'
        ? { classroomId: classroomId || undefined }
        : {
            newClassroom: {
              name: newClassroomName.trim(),
              academicYearId: newClassroomYearId,
            },
          }),
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Importar alunos"
      icon={<HiOutlineArrowUpTray />}
      className="max-w-5xl"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            isLoading={confirmMutation.isPending}
            disabled={!canConfirm}
          >
            Confirmar e salvar
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <div className="rounded-lg border-soft border-chalk-dust bg-chalk p-3">
          <p className="text-label font-medium text-slate-soft">Formato da planilha</p>
          <p className="mt-1 text-xs text-slate-mid">
            Quatro colunas, nesta ordem:{' '}
            <strong className="font-medium text-slate-dark">nome completo</strong>,{' '}
            <strong className="font-medium text-slate-dark">matrícula</strong> e{' '}
            <strong className="font-medium text-slate-dark">data de nascimento</strong> (opcional,
            DD/MM/AAAA) e{' '}
            <strong className="font-medium text-slate-dark">número de contato</strong> (opcional,
            com DDD). A primeira linha é o cabeçalho. O que ficar em branco pode ser preenchido
            depois, na edição do aluno.
          </p>
          <table className="mt-2 border-collapse text-2xs">
            <thead>
              <tr className="bg-white">
                <th className="border border-chalk-dust px-2 py-1 text-left font-medium">
                  Nome
                </th>
                <th className="border border-chalk-dust px-2 py-1 text-left font-medium">
                  Matrícula
                </th>
                <th className="border border-chalk-dust px-2 py-1 text-left font-medium">
                  Data de nascimento
                </th>
                <th className="border border-chalk-dust px-2 py-1 text-left font-medium">
                  Número de contato
                </th>
              </tr>
            </thead>
            <tbody className="text-slate-mid">
              <tr>
                <td className="border border-chalk-dust px-2 py-1">
                  Maria Silva dos Santos
                </td>
                <td className="border border-chalk-dust px-2 py-1">2026001</td>
                <td className="border border-chalk-dust px-2 py-1">15/03/2021</td>
                <td className="border border-chalk-dust px-2 py-1">(31) 98765-4321</td>
              </tr>
              <tr>
                <td className="border border-chalk-dust px-2 py-1">
                  João Pedro Oliveira
                </td>
                <td className="border border-chalk-dust px-2 py-1">2026002</td>
                <td className="border border-chalk-dust px-2 py-1">02/09/2021</td>
                <td className="border border-chalk-dust px-2 py-1">(31) 3456-7890</td>
              </tr>
            </tbody>
          </table>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
            onClick={() => void downloadStudentImportTemplate()}
          >
            Baixar modelo
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border-soft border-chalk-dust bg-chalk p-3">
            <p className="text-label font-medium text-slate-soft">Turma</p>
            <Tabs
              tabs={CLASSROOM_TABS}
              activeKey={classroomMode}
              onChange={(key) => setClassroomMode(key as ClassroomMode)}
              className="mt-1"
            />
            <div className="mt-3">
              {classroomMode === 'existing' ? (
                <Select
                  label="Matricular na turma (opcional)"
                  placeholder="Só cadastrar, sem matricular"
                  options={(classroomsQuery.data?.data ?? []).map((classroom) => ({
                    value: classroom.id,
                    label: classroom.name,
                  }))}
                  value={classroomId}
                  onChange={(event) => setClassroomId(event.target.value)}
                  helperText="Sem turma, o aluno fica cadastrado mas não aparece para nenhum professor."
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <Input
                    label="Nome da turma"
                    placeholder="Ex.: Maternal II — Manhã"
                    value={newClassroomName}
                    onChange={(event) => setNewClassroomName(event.target.value)}
                  />
                  <Select
                    label="Ano letivo"
                    placeholder="Selecione o ano"
                    options={(academicYearsQuery.data?.data ?? [])
                      .filter((year) => year.year === currentSchoolYear())
                      .map((year) => ({
                        value: year.id,
                        label: String(year.year),
                      }))}
                    helperText={`A turma nova é criada no ano letivo de ${currentSchoolYear()}.`}
                    value={newClassroomYearId}
                    onChange={(event) => setNewClassroomYearId(event.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
            <p className="text-label font-medium text-slate-soft">Enviar arquivo</p>

            <FileDropzone
              id="student-import-file"
              label="Planilha (.xlsx)"
              accept=".xlsx"
              file={file}
              onFileSelect={(selectedFile) => {
                setFile(selectedFile)
                previewMutation.reset()
              }}
            />

            <Button
              onClick={() => file && previewMutation.mutate(file)}
              disabled={!file || previewMutation.isPending}
              isLoading={previewMutation.isPending}
            >
              Processar planilha
            </Button>

            {previewMutation.isPending && (
              <div className="flex items-center gap-2 text-xs text-slate-mid">
                <Spinner size="sm" />
                Enviando e processando a planilha...
              </div>
            )}
            {previewMutation.isError && (
              <p className="text-xs text-crayon-red">
                {errorMessage(previewMutation.error, 'Não foi possível processar a planilha.')}
              </p>
            )}
          </div>
        </div>

        {preview && (
          <div className="flex gap-4">
            <div className="flex flex-[2] flex-col rounded-lg border-soft border-chalk-dust bg-white">
              <p className="border-b border-chalk-dust px-3 py-2 text-label font-medium text-slate-soft">
                Alunos identificados ({preview.validRows.length})
              </p>
              <div className="h-72 overflow-y-auto">
                {preview.validRows.length === 0 ? (
                  <p className="p-3 text-sm text-slate-mid">
                    Nenhum aluno válido foi identificado na planilha.
                  </p>
                ) : (
                  <ul className="divide-y divide-chalk-dust">
                    {preview.validRows.map((row) => (
                      <li
                        key={row.registrationNumber}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                      >
                        <span className="truncate text-slate-dark">{row.name}</span>
                        <span className="flex shrink-0 gap-3 text-slate-mid">
                          <span>
                            {row.dateOfBirth
                              ? formatDateOfBirth(row.dateOfBirth)
                              : 'Sem nascimento'}
                          </span>
                          <span>{row.contactPhone ?? 'Sem contato'}</span>
                          <span>{row.registrationNumber}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex-1 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
              <p className="text-label font-medium text-slate-soft">Resumo</p>
              <dl className="mt-2 flex flex-col gap-1 text-sm text-slate-dark">
                <div className="flex justify-between">
                  <dt className="text-slate-mid">Linhas na planilha</dt>
                  <dd>{preview.totalRows}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-mid">Alunos identificados</dt>
                  <dd>{preview.validRows.length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-mid">Com problema</dt>
                  <dd>{preview.rowErrors.length}</dd>
                </div>
              </dl>

              {preview.rowErrors.length > 0 && (
                <div className="mt-3 h-40 overflow-y-auto rounded-lg border-soft border-crayon-red bg-crayon-red-bg p-2">
                  <ul className="flex flex-col gap-1">
                    {preview.rowErrors.map((rowErr) => (
                      <li
                        key={`${rowErr.field}-${rowErr.issue}`}
                        className="text-2xs text-crayon-red"
                      >
                        {rowErr.field}: {rowErr.issue}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {confirmMutation.isError && (
          <p className="text-xs text-crayon-red">
            {errorMessage(confirmMutation.error, 'Não foi possível confirmar a importação.')}
          </p>
        )}
      </div>
    </Modal>
  )
}
