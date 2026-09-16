import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import {
  HiOutlineArrowDownTray,
  HiOutlineClipboardDocumentCheck,
  HiOutlineCloudArrowUp,
} from 'react-icons/hi2'
import { Badge, Button, Card, EmptyState, PencilLoader, Textarea } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  listMyReportSubmissions,
  uploadMyReportSubmissionFile,
  downloadMyReportSubmissionFile,
  type MyReportSubmission,
} from '@/services/myReportSubmissionsService'
import {
  REPORT_SUBMISSION_STATUS_LABELS,
  REPORT_SUBMISSION_STATUS_BADGE_VARIANT,
} from '@/services/reportSubmissionsService'
import { listMyClassrooms } from '@/services/myClassroomsService'
import { formatDate } from '@/utils/format'

const MY_REPORT_SUBMISSIONS_KEY = ['my-report-submissions']
const LOOKUP_SIZE = 100

// Estados em que o backend ainda aceita um novo arquivo (ver
// ReportSubmissionsService.UPLOADABLE_STATUSES) — só 'approved' fica de fora.
const UPLOADABLE_STATUSES = new Set(['pending', 'submitted', 'in_review', 'returned'])
const ACCEPTED_FILE_TYPES =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function SubmissionCard({
  submission,
  classroomName,
}: {
  submission: MyReportSubmission
  classroomName: string
}) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [teacherNotes, setTeacherNotes] = useState(submission.teacherNotes ?? '')

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      uploadMyReportSubmissionFile(submission.id, file, teacherNotes.trim() || undefined),
    onSuccess: () => {
      showToast({ message: 'Relatório enviado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: MY_REPORT_SUBMISSIONS_KEY })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível enviar o arquivo.',
        variant: 'error',
      }),
  })

  const canUpload = UPLOADABLE_STATUSES.has(submission.status)
  // "Atrasado" nunca é status persistido (mesma regra do gráfico agregado
  // do Diretor, ver MetricsService.getReportDelivery): só quem nunca chegou
  // a enviar nada ('pending') depois do prazo.
  const isLate =
    submission.status === 'pending' &&
    Boolean(submission.reportCycleDueDate) &&
    new Date(submission.reportCycleDueDate!).getTime() < Date.now()

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-slate-dark">{submission.reportCycleTitle}</p>
          <p className="text-xs text-slate-muted">{classroomName}</p>
        </div>
        <Badge variant={isLate ? 'danger' : REPORT_SUBMISSION_STATUS_BADGE_VARIANT[submission.status]}>
          {isLate ? 'Atrasado' : REPORT_SUBMISSION_STATUS_LABELS[submission.status]}
        </Badge>
      </div>

      {submission.reportCycleDueDate && (
        <p className="text-xs text-slate-muted">
          Prazo: {formatDate(submission.reportCycleDueDate)}
        </p>
      )}

      {submission.status === 'returned' && submission.returnReason && (
        <div className="rounded-lg border-soft border-crayon-red-bg bg-crayon-red-bg px-3 py-2 text-sm text-crayon-red">
          {submission.returnReason}
        </div>
      )}

      {submission.reviewedByName && submission.reviewedAt && (
        <p className="text-xs text-slate-muted">
          {submission.status === 'returned' ? 'Devolvido' : 'Aprovado'} por{' '}
          {submission.reviewedByName} em {formatDate(submission.reviewedAt)}
        </p>
      )}

      {submission.fileName && (
        <Button
          variant="secondary"
          size="sm"
          className="w-fit"
          leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
          onClick={() => downloadMyReportSubmissionFile(submission.id, submission.fileName!)}
        >
          {submission.fileName}
        </Button>
      )}

      {canUpload && (
        <div className="flex flex-col gap-2">
          <Textarea
            label="Observação para quem revisa (opcional)"
            placeholder="Ex.: atraso justificado por licença médica"
            value={teacherNotes}
            maxLength={1000}
            onChange={(event) => setTeacherNotes(event.target.value)}
          />
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            className="hidden"
            aria-label={`Enviar arquivo para ${submission.reportCycleTitle}`}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) uploadMutation.mutate(file)
            }}
          />
          {/* Sólido (primary), não contorno: é a ação principal deste
              card — muda o status do ciclo pra valer — e o contorno claro
              do secondary lia como texto simples, não como botão. */}
          <Button
            size="sm"
            leftIcon={<HiOutlineCloudArrowUp className="h-4 w-4" />}
            isLoading={uploadMutation.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {submission.fileName ? 'Enviar outro arquivo' : 'Enviar relatório'}
          </Button>
        </div>
      )}
    </Card>
  )
}

// "EntregaRelatorio" do Professor: uma por (ciclo, turma) já criada
// automaticamente pelo Diretor ao abrir o ciclo — aqui só falta anexar o
// arquivo. Sem esta tela a entrega nunca sai de 'pending', porque o serviço
// de upload (myReportSubmissionsService) não tinha nenhuma página que o
// chamasse.
export function MyReportSubmissionsPage() {
  const query = useQuery({
    queryKey: MY_REPORT_SUBMISSIONS_KEY,
    queryFn: () => listMyReportSubmissions({ pageSize: LOOKUP_SIZE }),
  })

  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsData = classroomsQuery.data?.data
  const classroomNameById = useMemo(
    () => new Map((classroomsData ?? []).map((item) => [item.id, item.name])),
    [classroomsData],
  )

  const submissions = query.data?.data ?? []

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Meus relatórios</h1>
          <p className="text-sm text-slate-mid">
            Envie o relatório do ciclo para cada turma sua.
          </p>
        </header>

        {query.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando relatórios" />
          </div>
        ) : query.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Não foi possível carregar seus relatórios"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : submissions.length === 0 ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Nenhum relatório para entregar"
            description="Quando a coordenação abrir um ciclo de relatório para sua turma, a entrega aparece aqui."
          />
        ) : (
          <CardGrid columns={2}>
            {submissions.map((submission) => (
              <SubmissionCard
                key={submission.id}
                submission={submission}
                classroomName={classroomNameById.get(submission.classroomId) ?? 'Turma'}
              />
            ))}
          </CardGrid>
        )}
      </PageContainer>
    </PageTransition>
  )
}
