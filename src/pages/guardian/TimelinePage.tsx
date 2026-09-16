import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { IconType } from 'react-icons'
import {
  HiOutlineCake,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineEyeDropper,
  HiOutlineFaceSmile,
  HiOutlineMoon,
  HiOutlineSparkles,
} from 'react-icons/hi2'
import { Button, EmptyState, MultiSelect, PencilLoader, Select, SpeakButton, Tabs } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { useValidatedSelection } from '@/hooks/useValidatedSelection'
import { CardGrid } from '@/components/data/CardGrid'
import { ListPagination } from '@/components/data/ListPagination'
import { RecordCard } from '@/components/data/RecordCard'
import { DevelopmentLevelLegend } from '@/components/data/DevelopmentLevelLegend'
import { GrowthMap } from '@/components/data/GrowthMap'
import { ApiError } from '@/services/apiClient'
import { listMyChildren, listChildRecords, fetchChildGrowthMap } from '@/services/myChildrenService'
import {
  listMyChildDailyLogs,
  DAILY_LOG_AMOUNT_EATEN_LABELS,
  DAILY_LOG_HYGIENE_TYPE_LABELS,
  DAILY_LOG_MOOD_LABELS,
  type DailyLog,
  type DailyLogCategory,
} from '@/services/dailyLogsService'
import { toISODateOnly } from '@/utils/calendarGrid'

type TimelineView = 'timeline' | 'growth' | 'daily'

const DAILY_LOG_CATEGORY_ICONS: Record<DailyLogCategory, IconType> = {
  sleep: HiOutlineMoon,
  feeding: HiOutlineCake,
  hygiene: HiOutlineEyeDropper,
  mood: HiOutlineFaceSmile,
}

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

function describeDailyLog(log: DailyLog): string {
  switch (log.category) {
    case 'sleep': {
      const start = log.sleepStartedAt ? formatTime(log.sleepStartedAt) : '?'
      const end = log.sleepEndedAt ? formatTime(log.sleepEndedAt) : '…'
      return `Dormiu das ${start} às ${end}`
    }
    case 'feeding':
      return [
        log.mealLabel ? `${log.mealLabel}:` : 'Alimentação:',
        log.amountEaten ? DAILY_LOG_AMOUNT_EATEN_LABELS[log.amountEaten] : '',
      ]
        .filter(Boolean)
        .join(' ')
    case 'hygiene':
      return log.hygieneType
        ? `Troca de fralda — ${DAILY_LOG_HYGIENE_TYPE_LABELS[log.hygieneType]}`
        : 'Troca de fralda'
    case 'mood':
      return log.mood ? `Humor: ${DAILY_LOG_MOOD_LABELS[log.mood]}` : 'Humor registrado'
    default:
      return ''
  }
}

const PAGE_SIZE = 20

export function TimelinePage() {
  const [searchParams] = useSearchParams()
  const [view, setView] = useState<TimelineView>('timeline')
  const [page, setPage] = useState(1)
  // Vazio = todos os filhos. Pré-preenchido por ?studentIds= quando a
  // navegação vem de um card "Timeline de [filho]" na Home — só na carga
  // inicial; depois disso o MultiSelect é a única fonte de verdade.
  const [childIds, setChildIds] = useState<string[]>(
    () => searchParams.get('studentIds')?.split(',').filter(Boolean) ?? [],
  )
  // O mapa de crescimento é sempre de UM filho por vez (a trilha por Campo
  // de Experiência não faz sentido misturando duas crianças) — seletor
  // separado do filtro multi-filho da linha do tempo.
  const [growthChildId, setGrowthChildId] = useState('')
  // O Diário também é sempre de um filho por vez, sempre um dia — mesmo
  // racional do seletor de crescimento.
  const [dailyChildId, setDailyChildId] = useState('')
  const [dailyCursor, setDailyCursor] = useState(() => startOfDay(new Date()))

  useEffect(() => {
    setPage(1)
  }, [childIds])

  const childrenQuery = useQuery({
    queryKey: ['my-children'],
    queryFn: listMyChildren,
  })

  const recordsQuery = useQuery({
    queryKey: ['child-records', { page, childIds }],
    queryFn: () => listChildRecords({ page, pageSize: PAGE_SIZE, studentIds: childIds }),
    enabled: view === 'timeline',
  })

  const childrenData = childrenQuery.data
  const children = useMemo(() => childrenData ?? [], [childrenData])
  const nameById = useMemo(
    () => new Map(children.map((child) => [child.id, child.name])),
    [children],
  )

  useValidatedSelection(children, growthChildId, setGrowthChildId)
  useValidatedSelection(children, dailyChildId, setDailyChildId)

  const growthQuery = useQuery({
    queryKey: ['child-growth-map', growthChildId],
    queryFn: () => fetchChildGrowthMap(growthChildId),
    enabled: view === 'growth' && Boolean(growthChildId),
  })

  const dailyDateIso = toISODateOnly(dailyCursor)
  const dailyLogsQuery = useQuery({
    queryKey: ['child-daily-logs', dailyChildId, dailyDateIso],
    queryFn: () => listMyChildDailyLogs(dailyChildId, dailyDateIso),
    enabled: view === 'daily' && Boolean(dailyChildId),
  })
  const dailyLogs = dailyLogsQuery.data ?? []

  const records = recordsQuery.data?.data ?? []
  const total = recordsQuery.data?.meta.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-4 hidden lg:block">
          <h1 className="text-title font-medium text-slate-dark">Acompanhamento</h1>
          <p className="text-sm text-slate-mid">A linha do tempo pedagógica do seu filho.</p>
        </header>

        <div className="mb-5">
          <Tabs
            tabs={[
              { key: 'timeline', label: 'Linha do tempo' },
              { key: 'growth', label: 'Crescimento' },
              { key: 'daily', label: 'Diário' },
            ]}
            activeKey={view}
            onChange={(key) => setView(key as TimelineView)}
          />
        </div>

        {view === 'timeline' ? (
          <>
            {/* Seletor em vez de chips: com vários filhos vinculados a lista de
                chips quebrava em várias linhas e empurrava o conteúdo para baixo. */}
            {children.length > 1 && (
              <div className="mb-5 sm:max-w-xs">
                <MultiSelect
                  aria-label="Filtrar por aluno"
                  placeholder={`Todos os alunos (${children.length})`}
                  options={children.map((child) => ({ value: child.id, label: child.name }))}
                  value={childIds}
                  onChange={setChildIds}
                />
              </div>
            )}

            {records.some((record) =>
              record.competencies?.some((competency) => competency.developmentLevel),
            ) && <DevelopmentLevelLegend />}

            {recordsQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <PencilLoader label="Carregando a timeline" />
              </div>
            ) : recordsQuery.isError ? (
              <EmptyState
                icon={<HiOutlineSparkles />}
                title="Não foi possível carregar a timeline"
                description={recordsQuery.error instanceof ApiError ? recordsQuery.error.message : undefined}
                action={<Button size="sm" onClick={() => recordsQuery.refetch()}>Tentar de novo</Button>}
              />
            ) : records.length === 0 ? (
              <EmptyState
                icon={<HiOutlineSparkles />}
                title="Nenhum registro ainda"
                description="Os registros do professor aparecerão aqui conforme forem criados."
              />
            ) : (
              <CardGrid>
                {records.map((record) => (
                  <RecordCard
                    key={record.id}
                    studentName={nameById.get(record.studentId) ?? 'Aluno'}
                    description={record.description}
                    recordType={record.recordType}
                    isDevelopmentMilestone={record.isDevelopmentMilestone}
                    recordedAt={record.recordedAt}
                    competencies={record.competencies}
                    authorLabel={record.teacherName ?? undefined}
                    audience="guardian"
                  />
                ))}
              </CardGrid>
            )}

            {total > PAGE_SIZE && (
              <ListPagination page={page} totalPages={totalPages} onPageChange={setPage} />
            )}
          </>
        ) : view === 'growth' ? (
          <>
            {children.length > 1 && (
              <div className="mb-5 sm:max-w-xs">
                <Select
                  label="Filho"
                  options={children.map((child) => ({ value: child.id, label: child.name }))}
                  value={growthChildId}
                  onChange={(event) => setGrowthChildId(event.target.value)}
                />
              </div>
            )}

            {growthQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <PencilLoader label="Montando o mapa de crescimento" />
              </div>
            ) : growthQuery.isError ? (
              <EmptyState
                icon={<HiOutlineSparkles />}
                title="Não foi possível carregar o mapa de crescimento"
                description={growthQuery.error instanceof ApiError ? growthQuery.error.message : undefined}
                action={<Button size="sm" onClick={() => growthQuery.refetch()}>Tentar de novo</Button>}
              />
            ) : growthQuery.data ? (
              <GrowthMap
                data={growthQuery.data}
                emptyMessage="Ainda não há registros avaliativos com nível para mostrar o crescimento."
              />
            ) : null}
          </>
        ) : (
          <>
            {children.length > 1 && (
              <div className="mb-5 sm:max-w-xs">
                <Select
                  label="Filho"
                  options={children.map((child) => ({ value: child.id, label: child.name }))}
                  value={dailyChildId}
                  onChange={(event) => setDailyChildId(event.target.value)}
                />
              </div>
            )}

            <div className="mb-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDailyCursor((current) => addDays(current, -1))}
                  aria-label="Dia anterior"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <HiOutlineChevronLeft className="h-5 w-5" />
                </button>
                <p className="min-w-32 text-center text-sm font-medium text-slate-dark">
                  {dailyCursor.toLocaleDateString('pt-BR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => setDailyCursor((current) => addDays(current, 1))}
                  aria-label="Próximo dia"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <HiOutlineChevronRight className="h-5 w-5" />
                </button>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setDailyCursor(startOfDay(new Date()))}>
                Hoje
              </Button>
            </div>

            {dailyLogsQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <PencilLoader label="Carregando o diário" />
              </div>
            ) : dailyLogsQuery.isError ? (
              <EmptyState
                icon={<HiOutlineSparkles />}
                title="Não foi possível carregar o diário"
                description={
                  dailyLogsQuery.error instanceof ApiError ? dailyLogsQuery.error.message : undefined
                }
                action={
                  <Button size="sm" onClick={() => dailyLogsQuery.refetch()}>
                    Tentar de novo
                  </Button>
                }
              />
            ) : dailyLogs.length === 0 ? (
              <EmptyState
                icon={<HiOutlineSparkles />}
                title="Nada registrado neste dia"
                description="Sono, alimentação, higiene e humor aparecem aqui conforme o professor for registrando."
              />
            ) : (
              <ul className="flex flex-col divide-y divide-chalk-dust rounded-xl border-soft border-chalk-dust bg-white px-4">
                {dailyLogs.map((log) => {
                  const Icon = DAILY_LOG_CATEGORY_ICONS[log.category]
                  return (
                    <li key={log.id} className="flex items-start gap-3 py-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-chalk text-slate-mid">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-dark">{describeDailyLog(log)}</p>
                        <p className="text-xs text-slate-muted">{formatTime(log.occurredAt)}</p>
                        {log.notes && (
                          <div className="mt-1 flex items-start gap-1.5">
                            <p className="text-xs text-slate-mid whitespace-pre-wrap">{log.notes}</p>
                            <SpeakButton text={log.notes} />
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </PageContainer>
    </PageTransition>
  )
}
