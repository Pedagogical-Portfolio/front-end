import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { HiAcademicCap } from 'react-icons/hi2'
import { Button, FormError, Input } from '@/components/ui'
import { PageTransition } from '@/components/layout'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { acceptGuardianInvite } from '@/services/guardianOnboardingService'

const schema = z.object({
  token: z.string().min(1, 'Informe o código do convite'),
  name: z.string().min(1, 'Informe seu nome'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo de 6 caracteres'),
})

type FormValues = z.infer<typeof schema>

export function AcceptInvitePage() {
  const { status, refreshSession } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { token: searchParams.get('token') ?? '', name: '', email: '', password: '' },
  })

  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await acceptGuardianInvite(values)
      await refreshSession()
      showToast({ message: 'Conta criada. Bem-vindo(a)!', variant: 'success' })
      navigate('/', { replace: true })
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : 'Não foi possível aceitar o convite.',
      )
    }
  })

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <PageTransition>
        <div className="w-full max-w-sm">
          <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-chalkboard text-white">
            <HiAcademicCap className="h-6 w-6" />
          </span>
          <h1 className="text-title font-medium text-slate-dark">Criar conta de responsável</h1>
          <p className="mt-1 text-sm text-slate-mid">
            Use o código de convite enviado pela escola para acompanhar seu filho.
          </p>

          <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-1">
            <Input label="Código do convite" error={errors.token?.message} {...register('token')} />
            <Input label="Seu nome" error={errors.name?.message} {...register('name')} />
            <Input
              label="E-mail"
              type="email"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Senha"
              type="password"
              autoComplete="new-password"
              placeholder="Mínimo de 6 caracteres"
              error={errors.password?.message}
              {...register('password')}
            />

            <FormError message={formError} />

            <Button type="submit" size="lg" isLoading={isSubmitting} className="mt-1 w-full">
              Criar conta
            </Button>
          </form>
        </div>
      </PageTransition>
    </div>
  )
}
