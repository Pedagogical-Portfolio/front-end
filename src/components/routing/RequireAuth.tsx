import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { PencilLoader } from '@/components/ui'

export interface RequireAuthProps {
  children: ReactNode
  // Só na rota /trocar-senha; sem a exceção o redirect criaria loop.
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

  if (user?.mustChangePassword && !allowMustChangePassword) {
    return <Navigate to="/trocar-senha" replace />
  }

  return <>{children}</>
}
