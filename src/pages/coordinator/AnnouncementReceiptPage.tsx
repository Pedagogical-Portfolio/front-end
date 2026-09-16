import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineBell } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { BackLink, PageContainer } from '@/components/layout'
import { PrintableSheet, PrintableTable, type PrintableColumn } from '@/components/print'
import { ApiError } from '@/services/apiClient'
import {
  fetchAnnouncement,
  getReadReceiptPanel,
  type ReceiptGuardian,
} from '@/services/announcementsService'
import { formatDate } from '@/utils/format'

const COLUMNS: PrintableColumn<ReceiptGuardian>[] = [
  {
    key: 'name',
    header: 'Responsável',
    value: (guardian) => guardian.name ?? '—',
  },
  {
    key: 'email',
    header: 'E-mail',
    value: (guardian) => guardian.email ?? '—',
  },
]

// Comprovante de envio de comunicado: o texto enviado + quem confirmou
// leitura e quem não. Serve de prova documental de que a família foi
// avisada, então o documento traz as duas listas — omitir os pendentes
// tornaria o comprovante enganoso.
export function AnnouncementReceiptPage() {
  const { announcementId = '' } = useParams()
  const navigate = useNavigate()

  const announcementQuery = useQuery({
    queryKey: ['announcement', announcementId],
    queryFn: () => fetchAnnouncement(announcementId),
    enabled: Boolean(announcementId),
  })

  const panelQuery = useQuery({
    queryKey: ['read-receipts', announcementId],
    queryFn: () => getReadReceiptPanel(announcementId),
    enabled: Boolean(announcementId),
  })

  const announcement = announcementQuery.data
  const panel = panelQuery.data
  const confirmed = panel?.confirmed ?? []
  const pending = panel?.pending ?? []
  const audience = confirmed.length + pending.length

  return (
    <PageContainer width="document">
      {announcementQuery.isLoading || panelQuery.isLoading ? (
        <div className="flex justify-center py-10">
          <PencilLoader label="Montando o comprovante" />
        </div>
      ) : announcementQuery.isError || panelQuery.isError ? (
        <EmptyState
          icon={<HiOutlineBell />}
          title="Não foi possível montar o comprovante"
          description={
            announcementQuery.error instanceof ApiError
              ? announcementQuery.error.message
              : panelQuery.error instanceof ApiError
                ? panelQuery.error.message
                : undefined
          }
          action={
            <Button
              size="sm"
              onClick={() => {
                announcementQuery.refetch()
                panelQuery.refetch()
              }}
            >
              Tentar de novo
            </Button>
          }
        />
      ) : !announcement ? (
        <EmptyState icon={<HiOutlineBell />} title="Comunicado não encontrado" />
      ) : (
        <PrintableSheet
          title={announcement.title}
          subtitle={`Comprovante de envio · ${formatDate(announcement.createdAt)}`}
          facts={[
            { label: 'Destinatários', value: String(audience) },
            { label: 'Confirmaram', value: String(confirmed.length) },
            { label: 'Sem confirmação', value: String(pending.length) },
          ]}
          downloadLabel="Baixar comprovante em PDF"
          signatures={[{ label: 'Coordenação' }]}
          controls={<BackLink onClick={() => navigate(-1)} />}
        >
          <section className="print-block mb-6">
            <h2 className="mb-2 text-sm font-medium text-slate-dark">Comunicado enviado</h2>
            <p className="print-muted text-sm leading-relaxed whitespace-pre-line text-slate-mid">
              {announcement.body}
            </p>
            {!announcement.requiresConfirmation && (
              <p className="print-muted mt-3 text-xs text-slate-soft">
                Este comunicado não exigia confirmação de leitura.
              </p>
            )}
          </section>

          <section className="mb-6">
            <h2 className="mb-3 text-sm font-medium text-slate-dark">
              Confirmaram a leitura ({confirmed.length})
            </h2>
            {confirmed.length === 0 ? (
              <p className="print-muted text-sm text-slate-mid">
                Nenhuma confirmação registrada até a emissão deste documento.
              </p>
            ) : (
              <PrintableTable
                columns={COLUMNS}
                items={confirmed}
                getRowKey={(guardian) => guardian.guardianId}
              />
            )}
          </section>

          <section>
            <h2 className="mb-3 text-sm font-medium text-slate-dark">
              Sem confirmação ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <p className="print-muted text-sm text-slate-mid">
                Todos os destinatários confirmaram a leitura.
              </p>
            ) : (
              <PrintableTable
                columns={COLUMNS}
                items={pending}
                getRowKey={(guardian) => guardian.guardianId}
              />
            )}
          </section>
        </PrintableSheet>
      )}
    </PageContainer>
  )
}
