import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineWrenchScrewdriver } from 'react-icons/hi2'
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Input,
  StatusDot,
} from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { getMaintenanceStatus, toggleMaintenance } from '@/services/systemSettingsService'

// Toggle rápido do modo de manutenção (seção 1.1 do pedido) — a flag mora
// no banco (SystemSettings), controlável só pelo Suporte, sem precisar de
// deploy/reinício. MaintenanceGuard, no backend, é quem de fato bloqueia
// todo o resto do sistema enquanto isso está ativo.
export function MaintenanceSettingsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')
  const [confirmingActivation, setConfirmingActivation] = useState(false)

  const query = useQuery({
    queryKey: ['system-settings', 'maintenance'],
    queryFn: getMaintenanceStatus,
  })

  useEffect(() => {
    setMessage(query.data?.maintenanceMessage ?? '')
  }, [query.data?.maintenanceMessage])

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const toggleMutation = useMutation({
    // Mensagem só é enviada ao ativar — ao desativar, o backend já ignora/
    // limpa sozinho (SystemSettingsService.toggleMaintenance), mas não faz
    // sentido nem tentar mandar o texto (possivelmente desatualizado, só
    // populado pelo efeito acima a partir do último estado ativo).
    mutationFn: (active: boolean) =>
      toggleMaintenance(active, active ? message.trim() || undefined : undefined),
    onSuccess: (_data, active) => {
      showToast({
        message: active ? 'Modo de manutenção ativado.' : 'Modo de manutenção desativado.',
        variant: 'success',
      })
      setConfirmingActivation(false)
      queryClient.invalidateQueries({ queryKey: ['system-settings'] })
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o modo de manutenção.'),
  })

  const isActive = query.data?.maintenanceModeActive ?? false

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <ListToolbar
          title="Manutenção"
          subtitle="Bloqueia o acesso de todo mundo além do Suporte, sem precisar de deploy."
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineWrenchScrewdriver />}
            title="Não foi possível carregar o estado da manutenção"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlineWrenchScrewdriver />}>
                Estado atual
              </CardTitle>
            </CardHeader>

            <div className="flex flex-col gap-4">
              <StatusDot
                active={!isActive}
                activeLabel="Sistema funcionando normalmente"
                inactiveLabel="Modo de manutenção ativo"
              />

              <Input
                label="Previsão de retorno (opcional)"
                placeholder="Ex.: Voltamos às 15h."
                helperText="Mostrado na tela de manutenção enquanto estiver ativa. Deixe em branco para a mensagem genérica."
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                disabled={isActive}
              />

              <div className="flex justify-end">
                {isActive ? (
                  <Button
                    variant="primary"
                    isLoading={toggleMutation.isPending}
                    onClick={() => toggleMutation.mutate(false)}
                  >
                    Desativar modo de manutenção
                  </Button>
                ) : (
                  <Button variant="danger" onClick={() => setConfirmingActivation(true)}>
                    Ativar modo de manutenção
                  </Button>
                )}
              </div>
            </div>
          </Card>
        )}

        <ConfirmDialog
          isOpen={confirmingActivation}
          title="Ativar modo de manutenção"
          description="Todo mundo além do Suporte vai ver a tela de manutenção até você desativar de novo — incluindo quem já está com uma tela aberta agora."
          confirmLabel="Ativar"
          isLoading={toggleMutation.isPending}
          onConfirm={() => toggleMutation.mutate(true)}
          onClose={() => setConfirmingActivation(false)}
        />
      </PageContainer>
    </PageTransition>
  )
}
