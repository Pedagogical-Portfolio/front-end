import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineBuildingLibrary } from 'react-icons/hi2'
import { Button, Input, Modal } from '@/components/ui'
import type { CreateSchoolInput, School } from '@/services/schoolsService'

const CNPJ_REGEX = /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/

const schema = z.object({
  name: z.string().min(1, 'Informe o nome'),
  cnpj: z
    .string()
    .min(1, 'Informe o CNPJ')
    .refine((value) => CNPJ_REGEX.test(value), 'Formato esperado: 00.000.000/0000-00'),
})

type FormValues = z.infer<typeof schema>

export interface SchoolFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (values: CreateSchoolInput) => Promise<unknown>
  school?: School | null
}

export function SchoolFormModal({ isOpen, onClose, onSubmit, school }: SchoolFormModalProps) {
  const isEditing = Boolean(school)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', cnpj: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    reset({ name: school?.name ?? '', cnpj: school?.cnpj ?? '' })
  }, [isOpen, school, reset])

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values)
      onClose()
    } catch {
      // O erro já virou aviso na tela; o formulário fica aberto para corrigir.
    }
  })

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? 'Editar escola' : 'Criar escola'} icon={<HiOutlineBuildingLibrary />}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-1">
        <Input
          label="Nome"
          placeholder="Nome da escola"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="CNPJ"
          placeholder="00.000.000/0000-00"
          error={errors.cnpj?.message}
          {...register('cnpj')}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEditing ? 'Salvar' : 'Criar escola'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
