import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineCalendarDays } from 'react-icons/hi2'
import { Button, DatePicker, Input, Modal } from '@/components/ui'
import type { AcademicYear, CreateAcademicYearInput } from '@/services/academicYearsService'
import { currentSchoolYear } from '@/utils/schoolYear'


const baseSchema = z.object({
  year: z
    .number({ message: 'Informe o ano' })
    .int('Ano inválido')
    .min(2000, 'Ano inválido'),
  startDate: z.string().min(1, 'Informe a data de início'),
  endDate: z.string().min(1, 'Informe a data de término'),
})

type FormValues = z.infer<typeof baseSchema>

// Novo ano letivo só do ano corrente, começando nele; o término pode cair no ano seguinte.
function buildSchema(isEditing: boolean, currentYear: number) {
  return baseSchema
    .refine((values) => values.endDate >= values.startDate, {
      path: ['endDate'],
      message: 'O término deve ser após o início',
    })
    .refine((values) => isEditing || values.startDate.startsWith(`${currentYear}-`), {
      path: ['startDate'],
      message: `O ano letivo novo precisa começar em ${currentYear}`,
    })
}

export interface AcademicYearFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateAcademicYearInput) => Promise<void>
  academicYear?: AcademicYear | null
}

export function AcademicYearFormModal({
  isOpen,
  onClose,
  onSubmit,
  academicYear,
}: AcademicYearFormModalProps) {
  const isEditing = Boolean(academicYear)
  const formId = useId()
  const currentYear = currentSchoolYear()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(buildSchema(isEditing, currentYear)),
    defaultValues: { year: currentYear, startDate: '', endDate: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({
      year: academicYear?.year ?? currentYear,
      startDate: academicYear?.startDate?.split('T')[0] ?? '',
      endDate: academicYear?.endDate?.split('T')[0] ?? '',
    })
  }, [isOpen, academicYear, currentYear, reset])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
    onClose()
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar ano letivo' : 'Novo ano letivo'}
      icon={<HiOutlineCalendarDays />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            {isEditing ? 'Salvar' : 'Criar ano letivo'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-1 pb-2">
        <Input
          label="Ano"
          type="number"
          readOnly={!isEditing}
          helperText={isEditing ? undefined : `Novos anos letivos só podem ser de ${currentYear}, o ano corrente.`}
          error={errors.year?.message}
          {...register('year', { valueAsNumber: true })}
        />
        <DatePicker label="Início" error={errors.startDate?.message} {...register('startDate')} />
        <DatePicker label="Término" error={errors.endDate?.message} {...register('endDate')} />
        <p className="rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2 text-sm text-slate-mid">
          {isEditing
            ? 'Se alguma das 3 etapas ficar fora do novo período, as etapas são redistribuídas e os prazos de relatório e o calendário acompanham.'
            : 'As 3 etapas são criadas automaticamente, dividindo o período em partes iguais. Dá para ajustar depois em Etapas.'}
        </p>
      </form>
    </Modal>
  )
}
