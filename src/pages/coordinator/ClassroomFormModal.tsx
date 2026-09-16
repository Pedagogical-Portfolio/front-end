import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineRectangleStack } from 'react-icons/hi2'
import { Button, Checkbox, Input, Select, Modal, type SelectOption } from '@/components/ui'
import type { Classroom, CreateClassroomInput } from '@/services/classroomsService'

const schema = z.object({
  name: z.string().min(1, 'Informe o nome da turma'),
  academicYearId: z.string().min(1, 'Selecione o ciclo letivo'),
  dailyLogEnabled: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export interface ClassroomFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateClassroomInput) => Promise<void>
  classroom?: Classroom | null
  academicYearOptions: SelectOption[]
}

export function ClassroomFormModal({
  isOpen,
  onClose,
  onSubmit,
  classroom,
  academicYearOptions,
}: ClassroomFormModalProps) {
  const isEditing = Boolean(classroom)
  const formId = useId()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', academicYearId: '', dailyLogEnabled: false },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({
      name: classroom?.name ?? '',
      academicYearId: classroom?.academicYearId ?? '',
      dailyLogEnabled: classroom?.dailyLogEnabled ?? false,
    })
  }, [isOpen, classroom, reset])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
    onClose()
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar turma' : 'Nova turma'}
      icon={<HiOutlineRectangleStack />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            {isEditing ? 'Salvar' : 'Criar turma'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-1 pb-2">
        <Input
          label="Nome da turma"
          placeholder="Ex.: Maternal II — Manhã"
          error={errors.name?.message}
          {...register('name')}
        />
        <Select
          label="Ciclo letivo"
          placeholder="Selecione o ciclo"
          options={academicYearOptions}
          error={errors.academicYearId?.message}
          {...register('academicYearId')}
        />
        <div className="mt-2">
          <Checkbox
            label="Ativar Relatório Diário"
            description="Sono, alimentação, higiene e humor — recomendado para berçário/maternal."
            {...register('dailyLogEnabled')}
          />
        </div>
      </form>
    </Modal>
  )
}
