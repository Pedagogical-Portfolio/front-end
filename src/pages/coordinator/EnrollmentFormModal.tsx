import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineClipboardDocumentList } from 'react-icons/hi2'
import { Button, DatePicker, Select, Modal, type SelectOption } from '@/components/ui'

const currentDate = '2026-07-22'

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
  studentOptions: SelectOption[]
  classroomOptions: SelectOption[]
}

export function EnrollmentFormModal({
  isOpen,
  onClose,
  onSubmit,
  studentOptions,
  classroomOptions,
}: EnrollmentFormModalProps) {
  const formId = useId()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { studentId: '', classroomId: '', startDate: currentDate },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({ studentId: '', classroomId: '', startDate: currentDate })
  }, [isOpen, reset])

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
        <Select
          label="Aluno"
          placeholder="Selecione o aluno"
          options={studentOptions}
          error={errors.studentId?.message}
          {...register('studentId')}
        />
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
