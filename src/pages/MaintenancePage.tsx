import { HiOutlineWrenchScrewdriver } from 'react-icons/hi2'
import { Card } from '@/components/ui'
import { PageTransition } from '@/components/layout'

export interface MaintenancePageProps {
  message?: string | null
}

// Tela pública mostrada sempre que o backend recusa uma requisição com
// MAINTENANCE_MODE (flag no banco ou variável de ambiente — as duas levam
// aqui, o motivo não importa pra quem está do lado de fora). Sem
// navegação, sem ação — só a mensagem, mesma identidade visual de
// LoginPage/ChangePasswordPage.
export function MaintenancePage({ message }: MaintenancePageProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-chalk px-4 py-10">
      <PageTransition>
        <Card className="w-full max-w-md p-6">
          <div className="flex flex-col items-center text-center">
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-chalkboard text-white">
              <HiOutlineWrenchScrewdriver className="h-6 w-6" />
            </span>
            <h1 className="text-title font-medium text-slate-dark">
              Sistema em manutenção
            </h1>
            <p className="mt-2 text-sm text-slate-mid">
              {message || 'Estamos fazendo uma manutenção rápida. Voltamos em breve.'}
            </p>
          </div>
        </Card>
      </PageTransition>
    </div>
  )
}
