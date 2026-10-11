import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlinePencilSquare } from 'react-icons/hi2'
import { Button } from './Button'
import { Input } from './Input'
import { Modal } from './Modal'
import { formatPhoneInput, PHONE_FORMAT_REGEX } from '@/utils/formatPhone'
import { ApiError } from '@/services/apiClient'

const schema = z.object({
  name: z.string().min(1, 'Informe o nome'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  phone: z
    .string()
    .min(1, 'Informe o telefone')
    .refine((value) => PHONE_FORMAT_REGEX.test(value), 'Telefone incompleto'),
})

export type EditAccountValues = z.infer<typeof schema>

export interface EditAccountModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  account: { name: string; email: string; phone: string | null } | null
  onSubmit: (values: EditAccountValues) => Promise<unknown>
}

// Mesmos campos do "Dados da conta" da Equipe: nome, e-mail de acesso e telefone.
export function EditAccountModal({ isOpen, onClose, title, account, onSubmit }: EditAccountModalProps) {
  const formId = useId()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditAccountValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '' },
  })

  useEffect(() => {
    if (!isOpen || !account) return
    reset({ name: account.name, email: account.email, phone: account.phone ?? '' })
  }, [isOpen, account, reset])

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values)
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: error.message })
      }
    }
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      icon={<HiOutlinePencilSquare />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            Salvar dados
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-1 pb-2">
        <Input label="Nome" error={errors.name?.message} {...register('name')} />
        <Input
          label="E-mail"
          type="email"
          helperText="É o e-mail que a pessoa usa para entrar no sistema."
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Telefone"
          type="tel"
          error={errors.phone?.message}
          {...register('phone', {
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              event.target.value = formatPhoneInput(event.target.value)
            },
          })}
        />
      </form>
    </Modal>
  )
}
