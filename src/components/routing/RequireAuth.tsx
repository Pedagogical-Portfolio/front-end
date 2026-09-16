import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { PencilLoader } from '@/components/ui'

export interface RequireAuthProps {
  children: ReactNode
  // true só na própria rota /trocar-senha — sem essa exceção, o redirect
  // abaixo criaria um loop (mustChangePassword manda pra lá, e lá também
  // está sob RequireAuth).
  allowMustChangePassword?: boolean
}

export function RequireAuth({ children, allowMustChangePassword = false }: RequireAuthProps) {
  const { status, user } = useAuth()

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <PencilLoader label="Carregando sua conta" />
      </div>
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />
  }

  // Conta ainda com senha temporária (Suporte criou um Coordenador) — sem
  // como navegar pra outro lugar do sistema antes de trocar. O backend
  // nunca bloqueia essas rotas por si só; isto é só o gate de UX.
  if (user?.mustChangePassword && !allowMustChangePassword) {
    return <Navigate to="/trocar-senha" replace />
  }

  return <>{children}</>
}
