import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { IconType } from 'react-icons'
import {
  HiOutlineCake,
  HiOutlineCheckCircle,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineEyeDropper,
  HiOutlineFaceSmile,
  HiOutlineMoon,
  HiOutlineUserGroup,
  HiOutlineXMark,
} from 'react-icons/hi2'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  FormError,
  Input,
  Modal,
  PencilLoader,
  Select,
  Textarea,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { useToast } from '@/hooks/useToast'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { useSelectionMode } from '@/hooks/useSelectionMode'
import { DAILY_LOG_OFFLINE_QUEUE_KEY } from '@/hooks/useOfflineDailyLogSync'
import { ApiError } from '@/services/apiClient'
import { listClassroomStudents, listMyClassrooms } from '@/services/myClassroomsService'
import type { Student } from '@/services/studentsService'
import { enqueueDailyLogBatch } from '@/services/offlineDailyLogQueue'
import { toISODateOnly } from '@/utils/calendarGrid'
import {
  createDailyLogBatch,
  listDailyLogs,
  DAILY_LOG_CATEGORY_LABELS,
  DAILY_LOG_AMOUNT_EATEN_LABELS,
  DAILY_LOG_HYGIENE_TYPE_LABELS,
  DAILY_LOG_MOOD_LABELS,
  type CreateDailyLogBatchInput,
  type DailyLog,
  type DailyLogCategory,
  type DailyLogAmountEaten,
  type DailyLogHygieneType,
  type DailyLogMood,
} from '@/services/dailyLogsService'
import { cn } from '@/utils/cn'

const DAILY_LOG_CATEGORIES: DailyLogCategory[] = ['sleep', 'feeding', 'hygiene', 'mood']

const CATEGORY_ICONS: Record<DailyLogCategory, IconType> = {
  sleep: HiOutlineMoon,
  feeding: HiOutlineCake,
  hygiene: HiOutlineEyeDropper,
  mood: HiOutlineFaceSmile,
}

const AMOUNT_EATEN_OPTIONS = (Object.keys(DAILY_LOG_AMOUNT_EATEN_LABELS) as DailyLogAmountEaten[]).map(
  (value) => ({ value, label: DAILY_LOG_AMOUNT_EATEN_LABELS[value] }),
)
const HYGIENE_TYPE_OPTIONS = (Object.keys(DAILY_LOG_HYGIENE_TYPE_LABELS) as DailyLogHygieneType[]).map(
  (value) => ({ value, label: DAILY_LOG_HYGIENE_TYPE_LABELS[value] }),
)
const MOOD_OPTIONS = (Object.keys(DAILY_LOG_MOOD_LABELS) as DailyLogMood[]).map((value) => ({
  value,
  label: DAILY_LOG_MOOD_LABELS[value],
}))

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function startOfDay(date: Date): Date {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

// Valor pronto para <input type="datetime-local">, no fuso local do
// dispositivo — diferente de formatDate (que trabalha com data pura), aqui
// a hora importa de verdade.
function nowLocalDateTimeValue(): string {
  const now = new Date()
  now.setSeconds(0, 0)
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function describeLog(log: DailyLog): string {
  switch (log.category) {
    case 'sleep': {
      const start = log.sleepStartedAt ? formatTime(log.sleepStartedAt) : '?'
      const end = log.sleepEndedAt ? formatTime(log.sleepEndedAt) : '…'
      return `${start}–${end}`
    }
    case 'feeding':
      return [log.mealLabel, log.amountEaten ? DAILY_LOG_AMOUNT_EATEN_LABELS[log.amountEaten] : null]
        .filter(Boolean)
        .join(' · ')
    case 'hygiene':
      return `${log.hygieneType ? DAILY_LOG_HYGIENE_TYPE_LABELS[log.hygieneType] : ''} · ${formatTime(log.occurredAt)}`
    case 'mood':
      return `${log.mood ? DAILY_LOG_MOOD_LABELS[log.mood] : ''} · ${formatTime(log.occurredAt)}`
    default:
      return ''
  }
}

interface QuickLogState {
  category: DailyLogCategory
  studentIds: string[]
}

function QuickLogModal({
  state,
  onClose,
  students,
  classroomId,
  onSubmitted,
}: {
  state: QuickLogState | null
  onClose: () => void
  students: Student[]
  classroomId: string
  onSubmitted: () => void
}) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const isOnline = useOnlineStatus()

  const [occurredAtInput, setOccurredAtInput] = useState('')
  const [sleepStartedAt, setSleepStartedAt] = useState('')
  const [sleepEndedAt, setSleepEndedAt] = useState('')
  const [mealLabel, setMealLabel] = useState('')
  const [amountEaten, setAmountEaten] = useState<DailyLogAmountEaten | ''>('')
  const [hygieneType, setHygieneType] = useState<DailyLogHygieneType | ''>('')
  const [mood, setMood] = useState<DailyLogMood | ''>('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!state) return
    setOccurredAtInput(nowLocalDateTimeValue())
    setSleepStartedAt(nowLocalDateTimeValue())
    setSleepEndedAt('')
    setMealLabel('')
    setAmountEaten('')
    setHygieneType('')
    setMood('')
    setNotes('')
    setError(null)
  }, [state])

  const category = state?.category
  const CategoryIcon = category ? CATEGORY_ICONS[category] : null
  const studentIds = state?.studentIds ?? []
  const studentNames = students
    .filter((student) => studentIds.includes(student.id))
    .map((student) => student.name)

  const queueOffline = async (payload: CreateDailyLogBatchInput) => {
    await enqueueDailyLogBatch(payload)
    await queryClient.invalidateQueries({ queryKey: DAILY_LOG_OFFLINE_QUEUE_KEY })
    showToast({
      message: 'Lançamento salvo offline — será sincronizado ao reconectar.',
      variant: 'info',
    })
    onSubmitted()
    onClose()
  }

  const submit = async () => {
    if (!category) return
    setError(null)

    if (category === 'sleep' && !sleepStartedAt) {
      setError('Informe o horário em que a criança dormiu.')
      return
    }
    if (category === 'feeding' && !amountEaten) {
      setError('Selecione quanto a criança comeu.')
      return
    }
    if (category === 'hygiene' && !hygieneType) {
      setError('Selecione o tipo.')
      return
    }
    if (category === 'mood' && !mood) {
      setError('Selecione o humor.')
      return
    }

    const occurredAtIso = new Date(
      category === 'sleep' ? sleepStartedAt : occurredAtInput,
    ).toISOString()

    const payload: CreateDailyLogBatchInput = {
      classroomId,
      category,
      occurredAt: occurredAtIso,
      sleepStartedAt: category === 'sleep' ? new Date(sleepStartedAt).toISOString() : undefined,
      sleepEndedAt:
        category === 'sleep' && sleepEndedAt ? new Date(sleepEndedAt).toISOString() : undefined,
      mealLabel: category === 'feeding' ? mealLabel.trim() || undefined : undefined,
      amountEaten: category === 'feeding' ? amountEaten || undefined : undefined,
      hygieneType: category === 'hygiene' ? hygieneType || undefined : undefined,
      mood: category === 'mood' ? mood || undefined : undefined,
      notes: notes.trim() || undefined,
      items: studentIds.map((studentId) => ({ studentId, offlineId: crypto.randomUUID() })),
    }

    setSubmitting(true)
    try {
      if (!isOnline) {
        await queueOffline(payload)
        return
      }
      const created = await createDailyLogBatch(payload)
      showToast({ message: `${created.length} lançamento(s) registrado(s).`, variant: 'success' })
      onSubmitted()
      onClose()
    } catch (submitError) {
      if (submitError instanceof ApiError) {
        setError(submitError.message)
        return
      }
      await queueOffline(payload)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={state !== null}
      onClose={onClose}
      title={category ? DAILY_LOG_CATEGORY_LABELS[category] : ''}
      icon={CategoryIcon && <CategoryIcon />}
      footer={
        <div className="flex flex-col gap-2">
          <FormError message={error} size="sm" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button onClick={submit} isLoading={submitting}>
              Salvar
            </Button>
          </div>
        </div>
      }
    >
      {state && (
        <div className="flex flex-col gap-3 pb-2">
          <div>
            <p className="text-label font-medium text-slate-soft">Para</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {studentNames.map((name) => (
                <Badge key={name} variant="success">
                  {name}
                </Badge>
              ))}
            </div>
          </div>

          {category === 'sleep' && (
            <>
              <Input
                label="Início do sono"
                type="datetime-local"
                value={sleepStartedAt}
                onChange={(event) => setSleepStartedAt(event.target.value)}
              />
              <Input
                label="Fim do sono (opcional)"
                type="datetime-local"
                value={sleepEndedAt}
                onChange={(event) => setSleepEndedAt(event.target.value)}
              />
            </>
          )}

          {category === 'feeding' && (
            <>
              <Input
                label="Refeição"
                placeholder="Ex.: Almoço"
                value={mealLabel}
                onChange={(event) => setMealLabel(event.target.value)}
              />
              <Select
                label="Quanto comeu"
                placeholder="Selecione"
                options={AMOUNT_EATEN_OPTIONS}
                value={amountEaten}
                onChange={(event) => setAmountEaten(event.target.value as DailyLogAmountEaten)}
              />
              <Input
                label="Horário"
                type="datetime-local"
                value={occurredAtInput}
                onChange={(event) => setOccurredAtInput(event.target.value)}
              />
            </>
          )}

          {category === 'hygiene' && (
            <>
              <Select
                label="Tipo"
                placeholder="Selecione"
                options={HYGIENE_TYPE_OPTIONS}
                value={hygieneType}
                onChange={(event) => setHygieneType(event.target.value as DailyLogHygieneType)}
              />
              <Input
                label="Horário"
                type="datetime-local"
                value={occurredAtInput}
                onChange={(event) => setOccurredAtInput(event.target.value)}
              />
            </>
          )}

          {category === 'mood' && (
            <>
              <Select
                label="Humor"
                placeholder="Selecione"
                options={MOOD_OPTIONS}
                value={mood}
                onChange={(event) => setMood(event.target.value as DailyLogMood)}
              />
              <Input
                label="Horário"
                type="datetime-local"
                value={occurredAtInput}
                onChange={(event) => setOccurredAtInput(event.target.value)}
              />
            </>
          )}

          <Textarea
            label="Observação (opcional)"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      )}
    </Modal>
  )
}

// Tela "Diário" — sono/alimentação/higiene/humor, sempre eventos pontuais
// (podem existir vários por dia por aluno). Só existe para turmas com o
// toggle do Coordenador ligado (botão de acesso já fica escondido em
// ClassroomStudentsPage quando a turma não tem). Mesmo padrão de seleção
// única/em lote já usado ali: tocar um ícone loga só aquele aluno; "Selecionar
// vários" + a barra flutuante loga o mesmo evento pra todos os selecionados
// de uma vez (ex.: a turma toda dormiu no mesmo horário).
export function DailyLogPage() {
  const { classroomId = '' } = useParams()

  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const { selectionMode, selected, selectedIds, toggle, enter, exit } = useSelectionMode()
  const [quickLog, setQuickLog] = useState<QuickLogState | null>(null)

  const dateIso = toISODateOnly(cursor)

  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })
  const classroomName = classroomsQuery.data?.data.find((item) => item.id === classroomId)?.name

  const studentsQuery = useQuery({
    queryKey: ['my-classroom-students', classroomId],
    queryFn: () => listClassroomStudents(classroomId),
    enabled: Boolean(classroomId),
  })
  const students = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data])

  const logsQuery = useQuery({
    queryKey: ['daily-logs', classroomId, dateIso],
    queryFn: () => listDailyLogs(classroomId, dateIso),
    enabled: Boolean(classroomId),
  })
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])
  const logsByStudent = useMemo(() => {
    const map = new Map<string, DailyLog[]>()
    for (const log of logs) {
      const list = map.get(log.studentId) ?? []
      list.push(log)
      map.set(log.studentId, list)
    }
    return map
  }, [logs])

  const goToday = () => setCursor(startOfDay(new Date()))
  const goPrevDay = () => setCursor((current) => addDays(current, -1))
  const goNextDay = () => setCursor((current) => addDays(current, 1))

  const handleSubmitted = () => {
    void logsQuery.refetch()
    exit()
  }

  return (
    <PageTransition>
      <PageContainer className="pb-28 lg:pb-8">
        <Breadcrumb
          items={[
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: classroomName ?? 'Turma', to: `/my-classrooms/${classroomId}` },
            { label: 'Diário' },
          ]}
        />

        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-title font-medium text-slate-dark">Diário</h1>
            <p className="text-sm text-slate-mid">
              {selectionMode
                ? 'Selecione os alunos para lançar o mesmo evento de uma vez.'
                : 'Toque num ícone para registrar sono, alimentação, higiene ou humor.'}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            aria-pressed={selectionMode}
            leftIcon={
              selectionMode ? (
                <HiOutlineXMark className="h-4 w-4" />
              ) : (
                <HiOutlineCheckCircle className="h-4 w-4" />
              )
            }
            onClick={() => (selectionMode ? exit() : enter())}
          >
            {selectionMode ? 'Cancelar seleção' : 'Selecionar vários'}
          </Button>
        </header>

        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goPrevDay}
              aria-label="Dia anterior"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
            >
              <HiOutlineChevronLeft className="h-5 w-5" />
            </button>
            <p className="min-w-32 text-center text-sm font-medium text-slate-dark">
              {cursor.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}
            </p>
            <button
              type="button"
              onClick={goNextDay}
              aria-label="Próximo dia"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
            >
              <HiOutlineChevronRight className="h-5 w-5" />
            </button>
          </div>
          <Button variant="secondary" size="sm" onClick={goToday}>
            Hoje
          </Button>
        </div>

        {studentsQuery.isLoading || logsQuery.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando o diário" />
          </div>
        ) : studentsQuery.isError || logsQuery.isError ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Não foi possível carregar o diário"
            description={
              logsQuery.error instanceof ApiError
                ? logsQuery.error.message
                : studentsQuery.error instanceof ApiError
                  ? studentsQuery.error.message
                  : undefined
            }
            action={
              <Button size="sm" onClick={() => { void studentsQuery.refetch(); void logsQuery.refetch() }}>
                Tentar de novo
              </Button>
            }
          />
        ) : students.length === 0 ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Nenhum aluno matriculado"
            description="Esta turma ainda não tem alunos matriculados."
          />
        ) : (
          <CardGrid columns={2}>
            {students.map((student) => {
              const studentLogs = logsByStudent.get(student.id) ?? []
              return (
                <Card
                  key={student.id}
                  className={cn(
                    'flex flex-col gap-2.5 py-3 transition-colors',
                    selectionMode && selected.has(student.id) && 'border-chalkboard-light bg-chalkboard-bg',
                  )}
                >
                  <div className="flex items-center gap-3">
                    {selectionMode && (
                      <Checkbox
                        label=""
                        aria-label={`Selecionar ${student.name}`}
                        checked={selected.has(student.id)}
                        onChange={() => toggle(student.id)}
                      />
                    )}
                    <Avatar name={student.name} size="sm" />
                    <span className="flex-1 text-base text-slate-dark">{student.name}</span>
                  </div>

                  {studentLogs.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {studentLogs.map((log) => {
                        const Icon = CATEGORY_ICONS[log.category]
                        return (
                          <span
                            key={log.id}
                            className="inline-flex items-center gap-1 rounded-full bg-chalk px-2 py-0.5 text-2xs text-slate-mid"
                          >
                            <Icon className="h-3 w-3" />
                            {describeLog(log)}
                          </span>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-2xs text-slate-muted">Nada registrado ainda hoje.</p>
                  )}

                  {!selectionMode && (
                    <div className="flex gap-1">
                      {DAILY_LOG_CATEGORIES.map((category) => {
                        const Icon = CATEGORY_ICONS[category]
                        return (
                          <button
                            key={category}
                            type="button"
                            aria-label={`Registrar ${DAILY_LOG_CATEGORY_LABELS[category]} para ${student.name}`}
                            onClick={() => setQuickLog({ category, studentIds: [student.id] })}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                          >
                            <Icon className="h-4 w-4" />
                          </button>
                        )
                      })}
                    </div>
                  )}
                </Card>
              )
            })}
          </CardGrid>
        )}

        {selectionMode && selected.size > 0 && (
          <div className="bottom-nav-offset fixed inset-x-0 z-40 border-t border-chalk-dust bg-white/95 px-4 py-3 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
            <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:px-0">
              <span className="text-sm text-slate-mid">
                {selected.size} selecionado{selected.size === 1 ? '' : 's'}
              </span>
              <div className="flex flex-wrap gap-2">
                {DAILY_LOG_CATEGORIES.map((category) => {
                  const Icon = CATEGORY_ICONS[category]
                  return (
                    <Button
                      key={category}
                      variant="secondary"
                      size="sm"
                      leftIcon={<Icon className="h-4 w-4" />}
                      onClick={() => setQuickLog({ category, studentIds: selectedIds })}
                    >
                      {DAILY_LOG_CATEGORY_LABELS[category]}
                    </Button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        <QuickLogModal
          state={quickLog}
          onClose={() => setQuickLog(null)}
          students={students}
          classroomId={classroomId}
          onSubmitted={handleSubmitted}
        />
      </PageContainer>
    </PageTransition>
  )
}
