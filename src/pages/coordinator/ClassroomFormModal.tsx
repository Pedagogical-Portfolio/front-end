import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { HiOutlineRectangleStack } from 'react-icons/hi2'
import { Button, Input, Select, Modal, type SelectOption } from '@/components/ui'
import { useClassroomTeacherNames } from '@/hooks/useClassroomTeacherNames'
import type { Classroom, CreateClassroomInput } from '@/services/classroomsService'

const schema = z.object({
  name: z.string().min(1, 'Informe o nome da turma'),
  academicYearId: z.string().min(1, 'Selecione o ano letivo'),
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
  const teacherNamesByClassroomId = useClassroomTeacherNames(isOpen && isEditing)
  const teacherNames = classroom ? teacherNamesByClassroomId.get(classroom.id) : undefined

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', academicYearId: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({
      name: classroom?.name ?? '',
      academicYearId: classroom?.academicYearId ?? '',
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
          label="Ano letivo"
          placeholder="Selecione o ano"
          options={academicYearOptions}
          error={errors.academicYearId?.message}
          {...register('academicYearId')}
        />
        <div className="rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2 text-sm text-slate-mid">
          {isEditing ? (
            <>
              Professor(a) da turma:{' '}
              <strong className="font-medium text-slate-dark">
                {teacherNames?.join(', ') ?? 'nenhum professor atribuído'}
              </strong>
              .{' '}
            </>
          ) : (
            'Depois de criar a turma, defina o professor dela em '
          )}
          <Link
            to="/teacher-assignments"
            className="font-medium text-chalkboard underline-offset-2 hover:underline"
          >
            {isEditing ? 'Trocar em Professores por turma' : 'Professores por turma'}
          </Link>
          {isEditing ? '' : '.'}
        </div>
      </form>
    </Modal>
  )
}
