import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineUserGroup } from 'react-icons/hi2'
import { Button, DatePicker, Input, Checkbox, Modal, Select, type SelectOption } from '@/components/ui'
import type { Student, CreateStudentInput } from '@/services/studentsService'

const studentSchema = z.object({
  name: z.string().min(1, 'Informe o nome do aluno'),
  dateOfBirth: z.string().min(1, 'Informe a data de nascimento'),
  imageConsentGiven: z.boolean(),
  classroomId: z.string(),
})

type StudentFormValues = z.infer<typeof studentSchema>

export interface StudentFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateStudentInput) => Promise<void>
  student?: Student | null
  classroomOptions?: SelectOption[]
}

export function StudentFormModal({
  isOpen,
  onClose,
  onSubmit,
  student,
  classroomOptions = [],
}: StudentFormModalProps) {
  const isEditing = Boolean(student)
  const formId = useId()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: { name: '', dateOfBirth: '', imageConsentGiven: false, classroomId: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({
      name: student?.name ?? '',
      dateOfBirth: student?.dateOfBirth?.split('T')[0] ?? '',
      imageConsentGiven: student?.imageConsentGiven ?? false,
      classroomId: '',
    })
  }, [isOpen, student, reset])

  const submit = handleSubmit(async ({ classroomId, ...values }) => {
    await onSubmit(isEditing ? values : { ...values, classroomId: classroomId || undefined })
    onClose()
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar aluno' : 'Novo aluno'}
      icon={<HiOutlineUserGroup />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          {/* `form` liga o botão do rodapé fixo ao formulário que rola acima. */}
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            {isEditing ? 'Salvar' : 'Criar aluno'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-1 pb-2">
        <Input
          label="Nome do aluno"
          placeholder="Nome completo"
          error={errors.name?.message}
          {...register('name')}
        />
        <DatePicker
          label="Data de nascimento"
          error={errors.dateOfBirth?.message}
          {...register('dateOfBirth')}
        />
        {!isEditing && (
          <Select
            label="Turma"
            helperText="Opcional: já matricula o aluno na turma escolhida."
            options={[{ value: '', label: 'Sem turma por enquanto' }, ...classroomOptions]}
            {...register('classroomId')}
          />
        )}
        <div className="py-2">
          <Checkbox
            label="Consentimento de imagem concedido"
            description="Autorização do responsável legal para uso da imagem do aluno."
            tooltip="Enquanto não for concedido, o upload de fotos e vídeos desse aluno fica bloqueado no sistema."
            {...register('imageConsentGiven')}
          />
        </div>
      </form>
    </Modal>
  )
}
