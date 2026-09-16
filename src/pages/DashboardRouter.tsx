import { lazy, Suspense } from 'react'
import { PencilLoader } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'

// Uma só rota (/dashboard) para os dois papéis, igual ao que a Home já faz
// por role — o dashboard do Coordenador (nível turma) e o do Diretor
// (nível institucional) são páginas totalmente diferentes, não uma view
// condicional dentro da mesma. Os dois import()s são lazy: cada um só
// baixa o próprio bundle de recharts, nunca os dois juntos.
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
