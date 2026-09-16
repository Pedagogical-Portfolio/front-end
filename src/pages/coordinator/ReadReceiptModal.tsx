import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineEye, HiOutlineArrowDownTray } from 'react-icons/hi2'
import { Button, Modal, PencilLoader, Badge } from '@/components/ui'
import { ApiError } from '@/services/apiClient'
import { getReadReceiptPanel } from '@/services/announcementsService'

export interface ReadReceiptModalProps {
  announcementId: string | null
  title: string
  onClose: () => void
}

export function ReadReceiptModal({ announcementId, title, onClose }: ReadReceiptModalProps) {
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['read-receipts', announcementId],
    queryFn: () => getReadReceiptPanel(announcementId as string),
    enabled: Boolean(announcementId),
  })

  const confirmed = query.data?.confirmedGuardianIds.length ?? 0
  const pending = query.data?.pendingGuardianIds.length ?? 0
  const total = confirmed + pending

  return (
    <Modal isOpen={Boolean(announcementId)} onClose={onClose} title="Confirmações de leitura" icon={<HiOutlineEye />}>
      <p className="mb-4 text-sm text-slate-mid">{title}</p>

      {query.isLoading ? (
        <div className="flex justify-center py-6">
          <PencilLoader label="Carregando confirmações" />
        </div>
      ) : query.isError ? (
        <p className="text-sm text-crayon-red">
          {query.error instanceof ApiError ? query.error.message : 'Erro ao carregar.'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-lg border-soft border-chalk-dust bg-chalk px-4 py-3">
            <span className="text-sm text-slate-mid">Confirmaram</span>
            <Badge variant="success">
              {confirmed} de {total}
            </Badge>
          </div>
          <div className="flex items-center justify-between rounded-lg border-soft border-chalk-dust bg-chalk px-4 py-3">
            <span className="text-sm text-slate-mid">Pendentes</span>
            <Badge variant={pending > 0 ? 'highlight' : 'neutral'}>{pending}</Badge>
          </div>
          {total === 0 && (
            <p className="text-xs text-slate-muted">
              Ainda não há responsáveis na audiência deste comunicado.
            </p>
          )}

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
            className="self-start"
            onClick={() => navigate(`/announcements/${announcementId}/comprovante`)}
          >
            Gerar comprovante
          </Button>
        </div>
      )}
    </Modal>
  )
}
