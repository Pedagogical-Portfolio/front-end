import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import {
  HiAcademicCap,
  HiOutlineCheck,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiOutlineXMark,
} from 'react-icons/hi2'
import { Button, Card, FormError, Input } from '@/components/ui'
import { PageTransition } from '@/components/layout'
import { useAuth } from '@/hooks/useAuth'
import { changePassword } from '@/services/authService'
import { ApiError } from '@/services/apiClient'
import { PASSWORD_POLICY_RULES, isPasswordPolicyCompliant } from '@/utils/passwordPolicy'
import { cn } from '@/utils/cn'

// currentPassword só é obrigatório fora do primeiro acesso — como isso
// depende de user.mustChangePassword (estado de sessão, não um campo
// irmão fixo), o schema é montado dinamicamente por buildSchema() em vez
// de uma forma estática única.
function buildSchema(isForced: boolean) {
  return z
    .object({
      currentPassword: z.string().optional(),
      newPassword: z.string().refine(isPasswordPolicyCompliant, {
        message: 'A senha não atende aos requisitos mínimos.',
      }),
      confirmPassword: z.string().min(1, 'Confirme a nova senha'),
    })
    .refine((values) => values.newPassword === values.confirmPassword, {
      message: 'As senhas não coincidem.',
      path: ['confirmPassword'],
    })
    .refine((values) => isForced || Boolean(values.currentPassword?.trim()), {
      message: 'Informe a senha atual.',
      path: ['currentPassword'],
    })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

// Compartilhada por primeiro acesso obrigatório (conta nascida com senha
// temporária, Suporte criando um Coordenador) e troca voluntária (qualquer
// perfil, a qualquer momento) — o modo vem direto de user.mustChangePassword,
// nunca de uma prop separada: uma prop poderia dessincronizar da sessão de
// verdade, o mesmo tipo de bug de duas fontes de verdade que o resto do
// app evita.
export function ChangePasswordPage() {
  const { user, logout, refreshSession } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const isForced = user?.mustChangePassword ?? false
  const schema = useMemo(() => buildSchema(isForced), [isForced])

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const newPassword = watch('newPassword')
  const confirmPassword = watch('confirmPassword')
  const canSubmit =
    isPasswordPolicyCompliant(newPassword ?? '') &&
    Boolean(confirmPassword) &&
    newPassword === confirmPassword

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await changePassword({
        currentPassword: isForced ? undefined : values.currentPassword,
        newPassword: values.newPassword,
      })
      await refreshSession()
      navigate('/', { replace: true })
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : 'Não foi possível trocar a senha.',
      )
    }
  })

  const handleCancel = () => {
    if (isForced) {
      logout()
      return
    }
    navigate(-1)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-chalk px-4 py-10">
      <PageTransition>
        <Card className="w-full max-w-md p-6">
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-chalkboard text-white">
              <HiAcademicCap className="h-6 w-6" />
            </span>
            <h1 className="text-title font-medium text-slate-dark">
              {isForced ? 'Crie uma nova senha' : 'Alterar senha'}
            </h1>
            <p className="mt-1 text-sm text-slate-mid">
              {isForced
                ? 'Sua conta foi criada com uma senha temporária — defina uma nova senha para continuar.'
                : 'Defina uma nova senha para sua conta.'}
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-1">
            {!isForced && (
              <Input
                label="Senha atual"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Digite sua senha atual"
                leftIcon={<HiOutlineLockClosed className="h-4 w-4" />}
                error={errors.currentPassword?.message}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowCurrent((visible) => !visible)}
                    aria-label={showCurrent ? 'Ocultar senha atual' : 'Mostrar senha atual'}
                    aria-pressed={showCurrent}
                    className="cursor-pointer rounded-md p-2 text-slate-soft transition-colors hover:bg-chalk-dust hover:text-slate-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-chalkboard-light"
                  >
                    {showCurrent ? (
                      <HiOutlineEyeSlash className="h-4 w-4" />
                    ) : (
                      <HiOutlineEye className="h-4 w-4" />
                    )}
                  </button>
                }
                {...register('currentPassword')}
              />
            )}

            <Input
              label="Nova senha"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Digite sua nova senha"
              leftIcon={<HiOutlineLockClosed className="h-4 w-4" />}
              error={errors.newPassword?.message}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowNew((visible) => !visible)}
                  aria-label={showNew ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                  aria-pressed={showNew}
                  className="cursor-pointer rounded-md p-2 text-slate-soft transition-colors hover:bg-chalk-dust hover:text-slate-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-chalkboard-light"
                >
                  {showNew ? (
                    <HiOutlineEyeSlash className="h-4 w-4" />
                  ) : (
                    <HiOutlineEye className="h-4 w-4" />
                  )}
                </button>
              }
              {...register('newPassword')}
            />

            <ul className="mb-2 flex flex-col gap-1 px-1">
              {PASSWORD_POLICY_RULES.map((rule) => {
                const satisfied = rule.test(newPassword ?? '')
                return (
                  <li
                    key={rule.key}
                    className={cn(
                      'flex items-center gap-2 text-xs transition-colors',
                      // chalkboard (não chalkboard-light) — mesmo verde do
                      // botão "Salvar" desta tela; o tom claro tinha
                      // contraste insuficiente sobre fundo branco.
                      satisfied ? 'text-chalkboard' : 'text-slate-soft',
                    )}
                  >
                    {satisfied ? (
                      <HiOutlineCheck className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <HiOutlineXMark className="h-3.5 w-3.5 shrink-0" />
                    )}
                    {rule.label}
                  </li>
                )
              })}
            </ul>

            <Input
              label="Confirmar nova senha"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Digite novamente a sua nova senha"
              leftIcon={<HiOutlineLockClosed className="h-4 w-4" />}
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <FormError message={formError} />

            <div className="mt-3 flex flex-col gap-2">
              <Button
                type="submit"
                size="lg"
                isLoading={isSubmitting}
                disabled={!canSubmit}
                className="w-full"
              >
                Salvar
              </Button>
              <Button type="button" variant="secondary" onClick={handleCancel} className="w-full">
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      </PageTransition>
    </div>
  )
}
