import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  HiAcademicCap,
  HiOutlineEnvelope,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
} from 'react-icons/hi2'
import { Button, FontSizeControl, FormError, Input } from '@/components/ui'
import { PageTransition } from '@/components/layout'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/services/apiClient'

const loginSchema = z.object({
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha'),
})

type LoginFormValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await login(values.email, values.password)
      navigate('/', { replace: true })
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível entrar. Tente novamente.',
      )
    }
  })

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-1/2 flex-col justify-between bg-chalkboard p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pencil text-slate-dark">
            <HiAcademicCap className="h-5 w-5" />
          </span>
          <span className="text-base font-medium">Portfólio Pedagógico</span>
        </div>
        <div className="max-w-sm">
          <h1 className="text-title font-medium">O caderno de conquistas da turma.</h1>
          <p className="mt-3 text-sm text-white/75">
            Registros pedagógicos, comunicados e o acompanhamento de cada aluno,
            reunidos em um só lugar.
          </p>
        </div>
        <p className="text-xs text-white/50">Educação Infantil · Ensino Fundamental</p>
      </aside>

      <main className="relative flex flex-1 items-center justify-center p-6">
        <FontSizeControl variant="light" className="absolute top-4 right-4" />
        <PageTransition>
          <div className="w-full max-w-sm">
            <div className="mb-8 lg:hidden">
              <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-chalkboard text-white">
                <HiAcademicCap className="h-6 w-6" />
              </span>
            </div>

            <h2 className="text-title font-medium text-slate-dark">Entrar</h2>
            <p className="mt-1 text-sm text-slate-mid">
              Acesse com o e-mail cadastrado pela coordenação.
            </p>

            <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-1">
              <Input
                label="E-mail"
                type="email"
                autoComplete="email"
                placeholder="voce@escola.dev"
                leftIcon={<HiOutlineEnvelope className="h-4 w-4" />}
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label="Senha"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                leftIcon={<HiOutlineLockClosed className="h-4 w-4" />}
                error={errors.password?.message}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={showPassword}
                    className="cursor-pointer rounded-md p-2 text-slate-soft transition-colors hover:bg-chalk-dust hover:text-slate-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-chalkboard-light"
                  >
                    {showPassword ? (
                      <HiOutlineEyeSlash className="h-4 w-4" />
                    ) : (
                      <HiOutlineEye className="h-4 w-4" />
                    )}
                  </button>
                }
                {...register('password')}
              />

              <FormError message={formError} />

              <Button type="submit" size="lg" isLoading={isSubmitting} className="mt-1 w-full">
                Entrar
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-slate-mid">
              Esqueceu a senha? Fale com a coordenação da sua escola.
            </p>

            <Link
              to="/sobre"
              className="mt-6 block text-center text-sm text-slate-mid underline decoration-chalk-dust underline-offset-2 transition-colors hover:text-chalkboard"
            >
              Sobre o sistema
            </Link>
          </div>
        </PageTransition>
      </main>
    </div>
  )
}
