import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { HiOutlineBell, HiOutlineArchiveBox } from 'react-icons/hi2'
import { Badge, Button, ConfirmDialog, Modal } from '@/components/ui'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { withdrawAnnouncement, type Announcement } from '@/services/announcementsService'
import { formatDate } from '@/utils/format'

export interface AnnouncementDetailModalProps {
  announcement: Announcement | null
  audienceLabel: string
  // Coordenador retira qualquer um; Professor, só os que publicou.
  canWithdraw: boolean
  onClose: () => void
}

// Texto inteiro do comunicado (a lista mostra só a primeira linha) e a única correção possível: retirar.
export function AnnouncementDetailModal({
  announcement,
  audienceLabel,
  canWithdraw,
  onClose,
}: AnnouncementDetailModalProps) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => withdrawAnnouncement(id),
    onSuccess: () => {
      showToast({ message: 'Comunicado retirado.', variant: 'success' })
      setConfirming(false)
      onClose()
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível retirar o comunicado.',
        variant: 'error',
      }),
  })

  const isWithdrawn = announcement?.status === 'inactive'

  return (
    <>
      <Modal
        isOpen={announcement !== null && !confirming}
        onClose={onClose}
        title={announcement?.title ?? ''}
        icon={<HiOutlineBell />}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            {canWithdraw && !isWithdrawn ? (
              <Button
                variant="danger-outline"
                leftIcon={<HiOutlineArchiveBox className="h-4 w-4" />}
                onClick={() => setConfirming(true)}
              >
                Retirar comunicado
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={onClose}>Fechar</Button>
          </div>
        }
      >
        {announcement && (
          <div className="flex flex-col gap-3 pb-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-mid">
              <Badge variant="tag">{audienceLabel}</Badge>
              <span>Publicado em {formatDate(announcement.createdAt)}</span>
              {isWithdrawn && <Badge variant="neutral">Retirado</Badge>}
            </div>
            <p className="rounded-lg border-soft border-chalk-dust bg-chalk p-3 text-sm whitespace-pre-line text-slate-dark">
              {announcement.body}
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={confirming}
        title="Retirar comunicado"
        description={
          <>
            <strong className="text-slate-dark">{announcement?.title}</strong> deixa de aparecer
            para professores e responsáveis. Não dá para desfazer: para corrigir, publique um novo
            comunicado.
          </>
        }
        confirmLabel="Retirar"
        tone="danger"
        isLoading={withdrawMutation.isPending}
        onConfirm={() => announcement && withdrawMutation.mutate(announcement.id)}
        onClose={() => setConfirming(false)}
      />
    </>
  )
}
