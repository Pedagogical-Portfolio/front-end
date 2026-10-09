import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineClipboardDocumentList } from 'react-icons/hi2'
import { Button, DatePicker, Select, Modal, type SelectOption } from '@/components/ui'

function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10)
}

const schema = z.object({
  studentId: z.string().min(1, 'Selecione o aluno'),
  classroomId: z.string().min(1, 'Selecione a turma'),
  startDate: z.string().min(1, 'Informe a data de início'),
})

type FormValues = z.infer<typeof schema>

export interface EnrollmentFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: FormValues) => Promise<void>
  // Lista completa (lista de Alunos) ou omitido quando `fixedStudent` já
  // decide o aluno (chamado a partir da própria página do aluno).
  studentOptions?: SelectOption[]
  classroomOptions: SelectOption[]
  // Fixa o aluno e esconde o select — sem isso, quem já está na página do
  // aluno precisaria escolher de novo alguém que já está vendo na tela.
  fixedStudent?: { id: string; name: string }
}

export function EnrollmentFormModal({
  isOpen,
  onClose,
  onSubmit,
  studentOptions = [],
  classroomOptions,
  fixedStudent,
}: EnrollmentFormModalProps) {
  const formId = useId()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      studentId: fixedStudent?.id ?? '',
      classroomId: '',
      startDate: todayDateOnly(),
    },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({ studentId: fixedStudent?.id ?? '', classroomId: '', startDate: todayDateOnly() })
  }, [isOpen, fixedStudent, reset])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
    onClose()
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nova matrícula"
      icon={<HiOutlineClipboardDocumentList />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            Matricular
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-1 pb-2">
        {fixedStudent ? (
          <p className="mb-1 text-sm text-slate-dark">
            Aluno: <span className="font-medium">{fixedStudent.name}</span>
          </p>
        ) : (
          <Select
            label="Aluno"
            placeholder="Selecione o aluno"
            options={studentOptions}
            error={errors.studentId?.message}
            {...register('studentId')}
          />
        )}
        <Select
          label="Turma"
          placeholder="Selecione a turma"
          options={classroomOptions}
          error={errors.classroomId?.message}
          {...register('classroomId')}
        />
        <DatePicker label="Início" error={errors.startDate?.message} {...register('startDate')} />
      </form>
    </Modal>
  )
}
