import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { HiOutlineBell, HiOutlineCheckCircle } from 'react-icons/hi2'
import { Badge, Button, Card, EmptyState, PencilLoader, SpeakButton } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { listMyAnnouncements, confirmReadReceipt } from '@/services/myAnnouncementsService'
import { formatDate } from '@/utils/format'

const PAGE_SIZE = 50

export function MyAnnouncementsPage() {
  const { showToast } = useToast()
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set())

  const query = useQuery({
    queryKey: ['my-announcements'],
    queryFn: () => listMyAnnouncements({ pageSize: PAGE_SIZE }),
  })

  const confirmMutation = useMutation({
    mutationFn: (id: string) => confirmReadReceipt(id),
    onSuccess: (_data, id) => {
      setConfirmed((current) => new Set(current).add(id))
      showToast({ message: 'Leitura confirmada.', variant: 'success' })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível confirmar.',
        variant: 'error',
      }),
  })

  const items = query.data?.data ?? []

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-6 hidden lg:block">
          <h1 className="text-title font-medium text-slate-dark">Comunicados</h1>
          <p className="text-sm text-slate-mid">Avisos da escola sobre seus filhos.</p>
        </header>

        {query.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando comunicados" />
          </div>
        ) : query.isError ? (
          <EmptyState
            icon={<HiOutlineBell />}
            title="Não foi possível carregar os comunicados"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<HiOutlineBell />}
            title="Nenhum comunicado"
            description="Você verá aqui os avisos enviados pela escola."
          />
        ) : (
          <CardGrid>
            {items.map((item) => {
              const isConfirmed = confirmed.has(item.id)
              return (
                <Card key={item.id} className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-base font-medium text-slate-dark">{item.title}</p>
                    {item.requiresConfirmation && (
                      <Badge variant={isConfirmed ? 'success' : 'highlight'}>
                        {isConfirmed ? 'Confirmado' : 'Confirmar'}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-slate-mid">{item.body}</p>
                  <p className="text-xs text-slate-muted">{formatDate(item.createdAt)}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <SpeakButton text={`${item.title}. ${item.body}`} className="self-start" />
                    {item.requiresConfirmation && !isConfirmed && (
                      <Button
                        size="sm"
                        leftIcon={<HiOutlineCheckCircle className="h-4 w-4" />}
                        isLoading={confirmMutation.isPending && confirmMutation.variables === item.id}
                        onClick={() => confirmMutation.mutate(item.id)}
                      >
                        Confirmar leitura
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </CardGrid>
        )}
      </PageContainer>
    </PageTransition>
  )
}
