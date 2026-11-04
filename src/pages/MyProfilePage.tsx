import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineKey, HiOutlineUserCircle } from 'react-icons/hi2'
import { Badge, Button, Card, EmptyState, Input, PencilLoader } from '@/components/ui'
import { PageContainer, PageHeader, PageTransition } from '@/components/layout'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { fetchCurrentUser, ROLE_LABELS, updateOwnProfile } from '@/services/authService'
import { formatPhoneInput, PHONE_FORMAT_REGEX } from '@/utils/formatPhone'

const profileSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome'),
  phone: z
    .string()
    .min(1, 'Informe o telefone')
    .refine((value) => PHONE_FORMAT_REGEX.test(value), 'Telefone incompleto'),
})

type ProfileValues = z.infer<typeof profileSchema>

export function MyProfilePage() {
  const { user: sessionUser, refreshSession } = useAuth()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  // Busca do servidor ao abrir: o usuário da sessão é o do login e pode estar desatualizado
  // (ex.: a coordenação trocou o telefone pela Equipe depois que a pessoa entrou).
  const profileQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: fetchCurrentUser })
  const user = profileQuery.data ?? sessionUser

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', phone: '' },
  })

  useEffect(() => {
    if (!profileQuery.data) return
    reset({ name: profileQuery.data.name ?? '', phone: profileQuery.data.phone ?? '' })
  }, [profileQuery.data, reset])

  const submit = handleSubmit(async (values) => {
    try {
      await updateOwnProfile(values)
      await Promise.all([
        refreshSession(),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
      ])
      showToast({ message: 'Seus dados foram atualizados.', variant: 'success' })
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar seus dados.',
        variant: 'error',
      })
    }
  })

  if (!user) return null

  if (profileQuery.isLoading) {
    return (
      <PageContainer width="narrow">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando seus dados" />
        </div>
      </PageContainer>
    )
  }

  if (profileQuery.isError && !profileQuery.data) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          icon={<HiOutlineUserCircle />}
          title="Não foi possível carregar seus dados"
          description={profileQuery.error instanceof ApiError ? profileQuery.error.message : undefined}
          action={
            <Button size="sm" onClick={() => void profileQuery.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      </PageContainer>
    )
  }

  // O e-mail é a identidade de login: quem troca é quem cria a conta.
  const emailOwner = user.role === 'coordinator' ? 'o Suporte' : 'a coordenação da escola'

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <PageHeader title="Meu perfil" subtitle="Seus dados de acesso ao sistema." />

        <div className="flex flex-col gap-4">
          <Card>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-medium text-slate-dark">Dados da conta</h2>
              <Badge variant="tag">{ROLE_LABELS[user.role]}</Badge>
            </div>
            <form onSubmit={submit} noValidate className="flex flex-col gap-1">
              <Input label="Nome" error={errors.name?.message} {...register('name')} />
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
              <Input
                label="E-mail"
                type="email"
                value={user.email ?? ''}
                disabled
                readOnly
                helperText={`É o e-mail que você usa para entrar. Para trocá-lo, fale com ${emailOwner}.`}
              />
              <div className="mt-3 flex justify-end">
                <Button type="submit" isLoading={isSubmitting} disabled={!isDirty}>
                  Salvar dados
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <h2 className="mb-1 text-base font-medium text-slate-dark">Senha</h2>
            <p className="mb-3 text-sm text-slate-mid">
              Troque a senha quando quiser; você vai precisar da senha atual.
            </p>
            <Button
              variant="secondary"
              leftIcon={<HiOutlineKey className="h-4 w-4" />}
              onClick={() => navigate('/trocar-senha')}
            >
              Alterar senha
            </Button>
          </Card>
        </div>
      </PageContainer>
    </PageTransition>
  )
}
