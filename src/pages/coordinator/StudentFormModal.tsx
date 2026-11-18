import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineUserGroup } from 'react-icons/hi2'
import { Button, DatePicker, Input, Checkbox, Modal, Select, type SelectOption } from '@/components/ui'
import { useClassroomTeacherNames } from '@/hooks/useClassroomTeacherNames'
import { ApiError } from '@/services/apiClient'
import type { Student, UpdateStudentInput } from '@/services/studentsService'
import { formatPhoneInput, isValidOptionalBrazilianPhone } from '@/utils/formatPhone'

const studentSchema = z.object({
  name: z.string().min(1, 'Informe o nome do aluno'),
  dateOfBirth: z.string().min(1, 'Informe a data de nascimento'),
  imageConsentGiven: z.boolean(),
  classroomId: z.string(),
  registrationNumber: z.string().trim().max(40, 'Use até 40 caracteres'),
  contactPhone: z
    .string()
    .refine(isValidOptionalBrazilianPhone, 'Informe DDD + número, como (31) 98765-4321'),
})

type StudentFormValues = z.infer<typeof studentSchema>

export type StudentFormSubmitValues = Required<
  Pick<UpdateStudentInput, 'name' | 'dateOfBirth' | 'imageConsentGiven'>
> &
  Pick<UpdateStudentInput, 'classroomId' | 'registrationNumber' | 'contactPhone'>

export interface StudentFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: StudentFormSubmitValues) => Promise<void>
  student?: Student | null
  classroomOptions?: SelectOption[]
  // Turma da matrícula vigente; só faz sentido na edição.
  currentClassroomId?: string | null
}

function teacherHelperText(names: string[] | undefined): string {
  if (!names || names.length === 0) return 'Esta turma ainda não tem professor atribuído.'
  return `Professor(a) da turma: ${names.join(', ')}`
}

export function StudentFormModal({
  isOpen,
  onClose,
  onSubmit,
  student,
  classroomOptions = [],
  currentClassroomId = null,
}: StudentFormModalProps) {
  const isEditing = Boolean(student)
  const formId = useId()
  const teacherNamesByClassroomId = useClassroomTeacherNames(isOpen)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      name: '',
      dateOfBirth: '',
      imageConsentGiven: false,
      classroomId: '',
      registrationNumber: '',
      contactPhone: '',
    },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({
      name: student?.name ?? '',
      dateOfBirth: student?.dateOfBirth?.split('T')[0] ?? '',
      imageConsentGiven: student?.imageConsentGiven ?? false,
      classroomId: (student && currentClassroomId) || '',
      registrationNumber: student?.registrationNumber ?? '',
      contactPhone: student?.contactPhone ?? '',
    })
  }, [isOpen, student, currentClassroomId, reset])

  const selectedClassroomId = watch('classroomId')
  const classroomChanged = isEditing && selectedClassroomId !== (currentClassroomId ?? '')

  const submit = handleSubmit(async ({ classroomId, registrationNumber, contactPhone, ...fields }) => {
    // Sem número, não envia: o campo vazio não apaga o que já estava cadastrado.
    const withRegistration = registrationNumber ? { ...fields, registrationNumber } : fields
    // O contato, ao contrário da matrícula, pode ser apagado: só vai quando muda (null = apagar).
    const contactChanged = contactPhone !== (student?.contactPhone ?? '')
    const values = contactChanged
      ? { ...withRegistration, contactPhone: contactPhone || null }
      : withRegistration
    try {
      if (!isEditing) {
        await onSubmit({ ...values, classroomId: classroomId || undefined })
      } else {
        await onSubmit(classroomChanged ? { ...values, classroomId: classroomId || null } : values)
      }
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && registrationNumber) {
        setError('registrationNumber', { type: 'server', message: error.message })
      }
    }
  })

  // A turma atual pode estar inativa; continua na lista para não sumir da edição.
  const options =
    currentClassroomId && !classroomOptions.some((option) => option.value === currentClassroomId)
      ? [...classroomOptions, { value: currentClassroomId, label: 'Turma atual (inativa)' }]
      : classroomOptions

  const classroomHelperText = selectedClassroomId
    ? teacherHelperText(teacherNamesByClassroomId.get(selectedClassroomId))
    : isEditing
      ? 'O aluno fica sem turma até ser matriculado de novo.'
      : 'Opcional: já matricula o aluno na turma escolhida.'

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
        <Input
          label="Matrícula da rede (opcional)"
          placeholder="Ex.: 2026001234"
          helperText="O mesmo número da planilha da secretaria. Não se repete entre alunos da rede."
          error={errors.registrationNumber?.message}
          {...register('registrationNumber')}
        />
        <Input
          label="Número de contato (opcional)"
          type="tel"
          placeholder="(31) 98765-4321"
          helperText="Telefone da família, para a escola ligar quando precisar (ex.: faltas seguidas)."
          error={errors.contactPhone?.message}
          {...register('contactPhone', {
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              event.target.value = formatPhoneInput(event.target.value)
            },
          })}
        />
        <Select
          label="Turma"
          helperText={classroomHelperText}
          options={[{ value: '', label: isEditing ? 'Sem turma' : 'Sem turma por enquanto' }, ...options]}
          {...register('classroomId')}
        />
        {classroomChanged && currentClassroomId && (
          <p className="mb-2 rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2 text-sm text-slate-mid">
            Se o aluno ainda não tem chamada nem avaliação na turma atual, a troca corrige o
            cadastro. Se já tem, ele muda de turma a partir de hoje e a turma anterior fica no
            histórico de matrículas.
          </p>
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
