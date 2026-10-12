import { useEffect, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineLink } from 'react-icons/hi2'
import { Button, MultiSelect, Select, Modal, type SelectOption } from '@/components/ui'
import type { CreateTeacherAssignmentsInput } from '@/services/teacherAssignmentsService'
import { cn } from '@/utils/cn'

const schema = z.object({
  teacherId: z.string().min(1, 'Selecione o professor'),
})

type FormValues = z.infer<typeof schema>

export interface TeacherAssignmentFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateTeacherAssignmentsInput) => Promise<void>
  teacherOptions: SelectOption[]
  classroomOptions: SelectOption[]
}

// Várias turmas de uma vez; aberto pela página de um professor, ele já vem escolhido.
export function TeacherAssignmentFormModal({
  isOpen,
  onClose,
  onSubmit,
  teacherOptions,
  classroomOptions,
}: TeacherAssignmentFormModalProps) {
  const formId = useId()
  const [classroomIds, setClassroomIds] = useState<string[]>([])
  const [classroomError, setClassroomError] = useState<string | null>(null)
  const singleTeacherId = teacherOptions.length === 1 ? teacherOptions[0].value : ''

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { teacherId: singleTeacherId },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({ teacherId: singleTeacherId })
    setClassroomIds([])
    setClassroomError(null)
  }, [isOpen, singleTeacherId, reset])

  const submit = handleSubmit(async (values) => {
    if (classroomIds.length === 0) {
      setClassroomError('Selecione ao menos uma turma')
      return
    }
    try {
      await onSubmit({ teacherId: values.teacherId, classroomIds })
      onClose()
    } catch {
      // O motivo (ex.: turma repetida) já apareceu em aviso; o formulário fica aberto para ajustar.
    }
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Atribuir professor às turmas"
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
        <div className="flex flex-col gap-1.5">
          <MultiSelect
            label="Turmas"
            placeholder="Selecione uma ou mais turmas"
            options={classroomOptions}
            value={classroomIds}
            onChange={(next) => {
              setClassroomIds(next)
              setClassroomError(null)
            }}
          />
          <p className={cn('min-h-4 text-xs', classroomError ? 'text-crayon-red' : 'text-slate-muted')}>
            {classroomError ??
              (classroomOptions.length === 0
                ? 'Todas as turmas ativas já têm professor. Para trocar, encerre a atribuição atual.'
                : 'Só aparecem turmas sem professor. Para trocar o professor de uma turma, encerre a atribuição atual.')}
          </p>
        </div>
      </form>
    </Modal>
  )
}
