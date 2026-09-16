import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineUserGroup } from 'react-icons/hi2'
import { Button, DatePicker, Input, Checkbox, Modal } from '@/components/ui'
import type { Student, CreateStudentInput } from '@/services/studentsService'

const studentSchema = z.object({
  name: z.string().min(1, 'Informe o nome do aluno'),
  dateOfBirth: z.string().min(1, 'Informe a data de nascimento'),
  imageConsentGiven: z.boolean(),
})

type StudentFormValues = z.infer<typeof studentSchema>

export interface StudentFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateStudentInput) => Promise<void>
  student?: Student | null
}

export function StudentFormModal({ isOpen, onClose, onSubmit, student }: StudentFormModalProps) {
  const isEditing = Boolean(student)
  const formId = useId()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: { name: '', dateOfBirth: '', imageConsentGiven: false },
  })

  // Repovoa o formulário sempre que abrir (novo = vazio, edição = dados do aluno).
  useEffect(() => {
    if (!isOpen) return
    reset({
      name: student?.name ?? '',
      dateOfBirth: student?.dateOfBirth?.split('T')[0] ?? '',
      imageConsentGiven: student?.imageConsentGiven ?? false,
    })
  }, [isOpen, student, reset])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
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
          {/* O submit vive no rodapé fixo; `form` religa o botão ao
              formulário que rola acima. */}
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
