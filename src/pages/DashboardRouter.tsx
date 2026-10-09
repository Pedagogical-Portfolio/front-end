import { lazy, Suspense } from 'react'
import { PencilLoader } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'

// Imports lazy: cada dashboard baixa só o próprio bundle de recharts.
const CoordinatorDashboardPage = lazy(() =>
  import('@/pages/coordinator/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
)
const PrincipalDashboardPage = lazy(() =>
  import('@/pages/principal/PrincipalDashboardPage').then((module) => ({
    default: module.PrincipalDashboardPage,
  })),
)

export function DashboardRouter() {
  const { user } = useAuth()

  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <PencilLoader label="Carregando o dashboard" />
        </div>
      }
    >
      {user?.role === 'principal' ? <PrincipalDashboardPage /> : <CoordinatorDashboardPage />}
    </Suspense>
  )
}
