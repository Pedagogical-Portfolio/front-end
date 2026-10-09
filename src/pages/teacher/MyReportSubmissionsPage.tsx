import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import {
  HiChevronRight,
  HiOutlineArrowDownTray,
  HiOutlineClipboardDocumentCheck,
  HiOutlineCloudArrowUp,
  HiOutlineRectangleStack,
} from 'react-icons/hi2'
import { Badge, Button, Card, EmptyState, PencilLoader, Textarea } from '@/components/ui'
import { BackLink, PageContainer, PageTransition } from '@/components/layout'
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
  REPORT_SUBMISSION_TYPES,
  REPORT_SUBMISSION_TYPE_LABELS,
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

// "Atrasado" nunca é status persistido (mesma regra do gráfico agregado do
// Diretor e da visão da Coordenação) — só quem nunca chegou a enviar nada
// ('pending') depois do prazo.
function isLateSubmission(submission: MyReportSubmission): boolean {
  return (
    submission.status === 'pending' &&
    Boolean(submission.reportCycleDueDate) &&
    new Date(submission.reportCycleDueDate!).getTime() < Date.now()
  )
}

// Ordem fixa (Frequência → Avaliação → Conteúdo), nunca alfabética — é a
// mesma ordem em que o pedido descreveu os 3 blocos.
function sortByType(submissions: MyReportSubmission[]): MyReportSubmission[] {
  return [...submissions].sort(
    (a, b) => REPORT_SUBMISSION_TYPES.indexOf(a.type) - REPORT_SUBMISSION_TYPES.indexOf(b.type),
  )
}

function SubmissionForm({ submission }: { submission: MyReportSubmission }) {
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
  const isLate = isLateSubmission(submission)
  const typeLabel = REPORT_SUBMISSION_TYPE_LABELS[submission.type]

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-slate-dark">{typeLabel}</p>
        <Badge variant={isLate ? 'danger' : REPORT_SUBMISSION_STATUS_BADGE_VARIANT[submission.status]}>
          {isLate ? 'Atrasado' : REPORT_SUBMISSION_STATUS_LABELS[submission.status]}
        </Badge>
      </div>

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
            aria-label={`Enviar arquivo de ${typeLabel}`}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) uploadMutation.mutate(file)
            }}
          />
          {/* Sólido (primary), não contorno: é a ação principal deste
              card — muda o status do bloco pra valer — e o contorno claro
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

// "EntregaRelatorio" do Professor: 3 por (ciclo, turma) — uma por bloco
// (Frequência/Avaliação/Conteúdo, item 1 do pedido de ajustes), cada uma
// com status/arquivo/revisão independentes. Fluxo em etapas — turma
// primeiro, depois etapa/bimestre, só então os 3 blocos de entrega — no
// mesmo espírito das três entregas por turma do espaço de trabalho
// (Avaliação BNCC/Frequência/Conteúdo diário): antes disto, uma grade só
// misturava todas as entregas de todas as turmas juntas, difícil de
// escanear com mais de uma turma, e cada etapa só tinha um arquivo
// genérico em vez de 3 blocos separados.
export function MyReportSubmissionsPage() {
  const [selectedClassroomId, setSelectedClassroomId] = useState<string | null>(null)
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null)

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

  const submissionsData = query.data?.data
  const submissions = useMemo(() => submissionsData ?? [], [submissionsData])

  const submissionsByClassroom = useMemo(() => {
    const map = new Map<string, MyReportSubmission[]>()
    for (const submission of submissions) {
      const list = map.get(submission.classroomId) ?? []
      list.push(submission)
      map.set(submission.classroomId, list)
    }
    return map
  }, [submissions])

  // Só turmas que de fato têm alguma entrega gerada (a coordenação ainda
  // não abriu ciclo pra outras) — mesmo escopo que a grade antiga já tinha,
  // só agrupado por turma em vez de tudo junto.
  const classroomIds = useMemo(
    () =>
      [...submissionsByClassroom.keys()].sort((a, b) =>
        (classroomNameById.get(a) ?? '').localeCompare(classroomNameById.get(b) ?? '', 'pt-BR'),
      ),
    [submissionsByClassroom, classroomNameById],
  )

  // Com uma turma só, não faz sentido obrigar a escolher — pula direto pra
  // etapa.
  const effectiveClassroomId =
    classroomIds.length === 1 ? classroomIds[0] : selectedClassroomId

  // Dentro de uma turma, cada etapa (CicloRelatorio) agora tem até 3
  // entregas — uma por bloco — em vez de uma só.
  const submissionsByCycle = useMemo(() => {
    const map = new Map<string, MyReportSubmission[]>()
    const items = effectiveClassroomId
      ? (submissionsByClassroom.get(effectiveClassroomId) ?? [])
      : []
    for (const submission of items) {
      const list = map.get(submission.reportCycleId) ?? []
      list.push(submission)
      map.set(submission.reportCycleId, list)
    }
    return map
  }, [effectiveClassroomId, submissionsByClassroom])
  const cycleIds = useMemo(
    () =>
      [...submissionsByCycle.keys()].sort((a, b) => {
        const titleA = submissionsByCycle.get(a)?.[0]?.reportCycleTitle ?? ''
        const titleB = submissionsByCycle.get(b)?.[0]?.reportCycleTitle ?? ''
        return titleA.localeCompare(titleB, 'pt-BR')
      }),
    [submissionsByCycle],
  )
  const selectedCycleSubmissions = selectedCycleId
    ? sortByType(submissionsByCycle.get(selectedCycleId) ?? [])
    : []

  const isLoading = query.isLoading || classroomsQuery.isLoading

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Meus relatórios</h1>
          <p className="text-sm text-slate-mid">
            Envie os 3 blocos do relatório (Frequência, Avaliação e Conteúdo) para cada turma sua.
          </p>
        </header>

        {isLoading ? (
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
        ) : selectedCycleSubmissions.length > 0 ? (
          <>
            <BackLink label="Etapas" className="mb-4" onClick={() => setSelectedCycleId(null)} />
            <h2 className="mb-1 text-sm font-medium text-slate-mid">
              {selectedCycleSubmissions[0].reportCycleTitle}
            </h2>
            {selectedCycleSubmissions[0].reportCycleDueDate && (
              <p className="mb-4 text-xs text-slate-muted">
                Prazo: {formatDate(selectedCycleSubmissions[0].reportCycleDueDate!)}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {selectedCycleSubmissions.map((submission) => (
                <SubmissionForm key={submission.id} submission={submission} />
              ))}
            </div>
          </>
        ) : effectiveClassroomId ? (
          <>
            {classroomIds.length > 1 && (
              <BackLink
                label="Turmas"
                className="mb-4"
                onClick={() => setSelectedClassroomId(null)}
              />
            )}
            <h2 className="mb-4 text-sm font-medium text-slate-mid">
              {classroomNameById.get(effectiveClassroomId) ?? 'Turma'} — escolha a etapa
            </h2>
            <CardGrid columns={3}>
              {cycleIds.map((cycleId) => {
                const cycleSubmissions = sortByType(submissionsByCycle.get(cycleId) ?? [])
                const first = cycleSubmissions[0]
                return (
                  <Card
                    key={cycleId}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedCycleId(cycleId)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setSelectedCycleId(cycleId)
                      }
                    }}
                    className="flex cursor-pointer flex-col gap-2 transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                  >
                    <p className="font-medium text-slate-dark">{first.reportCycleTitle}</p>
                    {first.reportCycleDueDate && (
                      <p className="text-xs text-slate-muted">
                        Prazo: {formatDate(first.reportCycleDueDate)}
                      </p>
                    )}
                    {/* Panorama dos 3 blocos, cada um com seu próprio
                        status — dá pra escanear sem entrar na etapa. */}
                    <div className="flex flex-wrap gap-1.5">
                      {cycleSubmissions.map((submission) => {
                        const isLate = isLateSubmission(submission)
                        return (
                          <Badge
                            key={submission.id}
                            variant={
                              isLate ? 'danger' : REPORT_SUBMISSION_STATUS_BADGE_VARIANT[submission.status]
                            }
                          >
                            {REPORT_SUBMISSION_TYPE_LABELS[submission.type]}:{' '}
                            {isLate ? 'Atrasado' : REPORT_SUBMISSION_STATUS_LABELS[submission.status]}
                          </Badge>
                        )
                      })}
                    </div>
                  </Card>
                )
              })}
            </CardGrid>
          </>
        ) : (
          <>
            <h2 className="mb-4 text-sm font-medium text-slate-mid">Escolha a turma</h2>
            <CardGrid columns={3}>
              {classroomIds.map((classroomId) => (
                <Card
                  key={classroomId}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedClassroomId(classroomId)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedClassroomId(classroomId)
                    }
                  }}
                  className="flex cursor-pointer items-center gap-3 transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-chalkboard-bg text-chalkboard">
                    <HiOutlineRectangleStack className="h-5 w-5" />
                  </span>
                  <span className="flex-1 text-base font-medium text-slate-dark">
                    {classroomNameById.get(classroomId) ?? 'Turma'}
                  </span>
                  <HiChevronRight className="h-5 w-5 text-slate-muted" />
                </Card>
              ))}
            </CardGrid>
          </>
        )}
      </PageContainer>
    </PageTransition>
  )
}
