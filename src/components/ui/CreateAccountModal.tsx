import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineClipboard, HiOutlineUserPlus } from 'react-icons/hi2'
import { Button } from './Button'
import { Input } from './Input'
import { Select } from './Select'
import { Modal } from './Modal'
import { FormError } from './FormError'
import { formatPhoneInput, PHONE_FORMAT_REGEX } from '@/utils/formatPhone'
import { listSchools } from '@/services/schoolsService'
import { ApiError } from '@/services/apiClient'

export interface CreateAccountValues {
  name: string
  email: string
  phone: string
  schoolId?: string
  role?: string
}

export interface CreateAccountResult {
  email: string
  temporaryPassword: string
}

export interface CreateAccountRoleOption {
  value: string
  label: string
}

export interface CreateAccountModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  // Coordenador (Suporte escolhe a escola) precisa do seletor; Professor
  // (Coordenador cria pra própria escola, implícita) e Suporte (schoolId
  // sempre nulo) não.
  showSchoolSelect?: boolean
  // Tela "Usuários" (Professor/Pedagogo unificados): perfil de acesso vem
  // antes de tudo, escolhido pelo Coordenador — os outros chamadores
  // (Equipe de Coordenador/Suporte, Pedagogos) não usam, o papel já é fixo
  // pelo endpoint que cada um chama.
  showRoleSelect?: boolean
  roleOptions?: CreateAccountRoleOption[]
  onSubmit: (values: CreateAccountValues) => Promise<CreateAccountResult>
}

// Único formulário de criação de conta de equipe (Coordenador/Professor/
// Suporte) — os 3 fluxos compartilham nome/e-mail/telefone + senha
// temporária gerada mostrada uma única vez; só o seletor de escola muda.
export function CreateAccountModal({
  isOpen,
  onClose,
  title,
  showSchoolSelect = false,
  showRoleSelect = false,
  roleOptions = [],
  onSubmit,
}: CreateAccountModalProps) {
  const [created, setCreated] = useState<CreateAccountResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const schoolsQuery = useQuery({
    queryKey: ['schools', 'lookup'],
    queryFn: () => listSchools(),
    enabled: isOpen && showSchoolSelect,
  })
  const schoolOptions = (schoolsQuery.data ?? []).map((school) => ({
    value: school.id,
    label: school.name,
  }))

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().min(1, 'Informe o nome'),
        email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
        phone: z
          .string()
          .min(1, 'Informe o telefone')
          .refine((value) => PHONE_FORMAT_REGEX.test(value), 'Telefone incompleto'),
        schoolId: showSchoolSelect
          ? z.string().min(1, 'Selecione a escola')
          : z.string().optional(),
        role: showRoleSelect
          ? z.string().min(1, 'Selecione o perfil de acesso')
          : z.string().optional(),
      }),
    [showSchoolSelect, showRoleSelect],
  )

  type FormValues = z.infer<typeof schema>

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', schoolId: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    setCreated(null)
    setCopied(false)
    setFormError(null)
    reset({ name: '', email: '', phone: '', schoolId: '', role: '' })
  }, [isOpen, reset])

  const submit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const result = await onSubmit({
        name: values.name,
        email: values.email,
        phone: values.phone,
        ...(showSchoolSelect ? { schoolId: values.schoolId } : {}),
        ...(showRoleSelect ? { role: values.role } : {}),
      })
      setCreated(result)
    } catch (error) {
      // Conflito de e-mail (o único caso de 409 nos 3 fluxos que usam este
      // modal) aparece perto do campo que causou o problema, não só como
      // notificação de canto — a página que chama onSubmit já mostra um
      // toast; aqui é o reforço visível de verdade, junto do campo.
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: error.message })
      } else {
        setFormError(
          error instanceof ApiError ? error.message : 'Não foi possível criar a conta.',
        )
      }
    }
  })

  const copyPassword = async () => {
    if (!created) return
    await navigator.clipboard?.writeText(created.temporaryPassword)
    setCopied(true)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} icon={<HiOutlineUserPlus />}>
      {created ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-mid">
            Conta criada para <strong className="font-medium text-slate-dark">{created.email}</strong>.
            Repasse a senha temporária abaixo — a pessoa precisará trocá-la no primeiro
            acesso.
          </p>
          <div className="flex items-center gap-2 rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2">
            <code className="flex-1 truncate text-sm text-slate-dark">
              {created.temporaryPassword}
            </code>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<HiOutlineClipboard className="h-4 w-4" />}
              onClick={copyPassword}
            >
              {copied ? 'Copiada' : 'Copiar'}
            </Button>
          </div>
          <div className="mt-2 flex justify-end">
            <Button type="button" onClick={onClose}>
              Concluir
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-1">
          {showRoleSelect && (
            <Select
              label="Perfil de acesso"
              options={roleOptions}
              placeholder="Selecione o perfil"
              error={errors.role?.message}
              {...register('role')}
            />
          )}
          <Input
            label="Nome"
            placeholder="Nome completo"
            error={errors.name?.message}
            {...register('name')}
          />
          <Input
            label="E-mail"
            type="email"
            placeholder="pessoa@escola.dev"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Telefone"
            type="tel"
            placeholder="(11) 98765-4321"
            error={errors.phone?.message}
            {...register('phone', {
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                event.target.value = formatPhoneInput(event.target.value)
              },
            })}
          />
          {showSchoolSelect && (
            <Select
              label="Escola"
              options={schoolOptions}
              placeholder={schoolsQuery.isLoading ? 'Carregando…' : 'Selecione a escola'}
              error={errors.schoolId?.message}
              {...register('schoolId')}
            />
          )}
          <FormError message={formError} />
          <div className="mt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Criar conta
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
