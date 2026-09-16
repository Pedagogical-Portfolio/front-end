import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineLink } from 'react-icons/hi2'
import { Button, Select, Modal, type SelectOption } from '@/components/ui'
import type { CreateTeacherAssignmentInput } from '@/services/teacherAssignmentsService'

const schema = z.object({
  teacherId: z.string().min(1, 'Selecione o professor'),
  classroomId: z.string().min(1, 'Selecione a turma'),
})

type FormValues = z.infer<typeof schema>

export interface TeacherAssignmentFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateTeacherAssignmentInput) => Promise<void>
  teacherOptions: SelectOption[]
  classroomOptions: SelectOption[]
}

export function TeacherAssignmentFormModal({
  isOpen,
  onClose,
  onSubmit,
  teacherOptions,
  classroomOptions,
}: TeacherAssignmentFormModalProps) {
  const formId = useId()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { teacherId: '', classroomId: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({ teacherId: '', classroomId: '' })
  }, [isOpen, reset])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
    onClose()
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Atribuir professor à turma"
      icon={<HiOutlineLink />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            Atribuir
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-1 pb-2">
        <Select
          label="Professor"
          placeholder="Selecione o professor"
          options={teacherOptions}
          error={errors.teacherId?.message}
          {...register('teacherId')}
        />
        <Select
          label="Turma"
          placeholder="Selecione a turma"
          options={classroomOptions}
          error={errors.classroomId?.message}
          {...register('classroomId')}
        />
      </form>
    </Modal>
  )
}
