import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArrowUpTray,
  HiOutlineCalendarDays,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineFlag,
  HiOutlinePencilSquare,
  HiOutlineQueueList,
  HiOutlineSquares2X2,
  HiOutlineTrash,
} from 'react-icons/hi2'
import { Button, ConfirmDialog, EmptyState, Modal, PencilLoader, SpeakButton } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { CalendarCategorySwatch } from '@/components/data/CalendarCategorySwatch'
import { LegendTable } from '@/components/data/LegendTable'
import { CalendarImportModal, type CalendarImportTab } from './CalendarImportModal'
import {
  listCalendarEvents,
  listMyCalendarEvents,
  toggleCalendarEventStatus,
  CALENDAR_EVENT_CATEGORY_LABELS,
  CALENDAR_EVENT_CATEGORY_ICONS,
  CALENDAR_EVENT_CATEGORY_BADGE_CLASSES,
  CALENDAR_EVENT_CATEGORIES_IN_LEGEND_ORDER,
  type CalendarEvent,
} from '@/services/calendarEventsService'
import {
  buildMonthGrid,
  eventTouchesDay,
  parseDateOnly,
  toISODateOnly,
  MONTH_LABELS,
  WEEKDAY_LABELS,
} from '@/utils/calendarGrid'
import { formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'

const MAX_EVENTS_PER_DAY = 2
const LIST_VIEW_WINDOW_DAYS = 180
const CALENDAR_EVENTS_KEY = 'calendar-events'

type ViewMode = 'grid' | 'list'

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

// Rótulo de dia legível: hoje/amanhã em vez da data crua, mesma ideia já
// usada em MyRecordsPage (lá é "Hoje/Ontem", aqui olhando pra frente).
function dayHeading(date: Date): string {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const compare = new Date(date)
  compare.setHours(0, 0, 0, 0)
  const diffDays = Math.round((compare.getTime() - today.getTime()) / 86_400_000)
  if (diffDays === 0) return 'Hoje'
  if (diffDays === 1) return 'Amanhã'
  return date.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })
}

function formatEventPeriod(event: CalendarEvent): string {
  const start = formatDate(event.startDate)
  const end = formatDate(event.endDate)
  return start === end ? start : `${start} até ${end}`
}

function audienceLabel(event: CalendarEvent): string {
  if (event.audienceScope === 'school') return 'Escola toda'
  if (event.classroomNames.length === 0) return 'Turma(s)'
  return event.classroomNames.join(', ')
}

function EventCategoryBadge({ category }: { category: CalendarEvent['category'] }) {
  const Icon = CALENDAR_EVENT_CATEGORY_ICONS[category]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        CALENDAR_EVENT_CATEGORY_BADGE_CLASSES[category],
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {CALENDAR_EVENT_CATEGORY_LABELS[category]}
    </span>
  )
}

function eventTooltip(event: CalendarEvent): string {
  return `${event.title} — ${CALENDAR_EVENT_CATEGORY_LABELS[event.category]}`
}

// Tooltip do dia inteiro: nome e tipo de tudo que tem nele — o chip corta o
// texto e a cor sozinha não basta.
function dayTooltip(dayEvents: CalendarEvent[]): string | undefined {
  return dayEvents.length > 0 ? dayEvents.map(eventTooltip).join('\n') : undefined
}

// Mesma tabela compacta da legenda da Frequência (LegendTable), com o
// quadradinho de cor + ícone que também aparece em cada registro do
// calendário — legenda e registros leem o mesmo mapa de calendarEventsService.
function CalendarLegend() {
  return (
    <LegendTable
      className="mt-4"
      ariaLabel="Legenda das cores do calendário"
      items={CALENDAR_EVENT_CATEGORIES_IN_LEGEND_ORDER.map((category) => ({
        key: category,
        label: CALENDAR_EVENT_CATEGORY_LABELS[category],
        swatch: <CalendarCategorySwatch category={category} />,
      }))}
    />
  )
}

function EventListRow({ event, onClick }: { event: CalendarEvent; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard"
    >
      <span className="mt-0.5">
        <CalendarCategorySwatch category={event.category} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-dark">{event.title}</p>
        <p className="text-xs text-slate-mid">
          {CALENDAR_EVENT_CATEGORY_LABELS[event.category]} · {formatEventPeriod(event)}
        </p>
      </div>
    </button>
  )
}

export function CalendarPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [cursor, setCursor] = useState(() => {
    const date = new Date()
    date.setDate(1)
    date.setHours(0, 0, 0, 0)
    return date
  })
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const [deletingEvent, setDeletingEvent] = useState<CalendarEvent | null>(null)
  const [importTab, setImportTab] = useState<CalendarImportTab | null>(null)

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const grid = useMemo(() => buildMonthGrid(year, month), [year, month])

  const today = new Date()
  const rangeStart = viewMode === 'grid' ? grid[0].date : today
  const rangeEnd = viewMode === 'grid' ? grid[grid.length - 1].date : addDays(today, LIST_VIEW_WINDOW_DAYS)
  const fromIso = toISODateOnly(rangeStart)
  const toIso = toISODateOnly(rangeEnd)

  const eventsQuery = useQuery({
    queryKey: [CALENDAR_EVENTS_KEY, user?.role, fromIso, toIso],
    queryFn: () =>
      user?.role === 'guardian' ? listMyCalendarEvents(fromIso, toIso) : listCalendarEvents(fromIso, toIso),
    enabled: Boolean(user),
  })
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data])

  const canCreate =
    user?.role === 'teacher' || user?.role === 'coordinator' || user?.role === 'principal'
  // Só Coordenador mexe no calendário letivo (feriados/recessos), por
  // planilha ou pelo botão de feriados nacionais — nem o Diretor, que já
  // pode criar eventos sociais.
  const canManageSchoolCalendar = user?.role === 'coordinator'

  const canModify = (event: CalendarEvent): boolean =>
    event.sourceType === 'manual' &&
    (user?.role === 'coordinator' ||
      user?.role === 'principal' ||
      event.createdById === user?.userId)

  const deleteMutation = useMutation({
    mutationFn: (id: string) => toggleCalendarEventStatus(id, 'inactive'),
    onSuccess: () => {
      showToast({ message: 'Evento excluído.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: [CALENDAR_EVENTS_KEY] })
      setDeletingEvent(null)
      setSelectedEvent(null)
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível excluir o evento.',
        variant: 'error',
      }),
  })

  function eventsForDay(date: Date): CalendarEvent[] {
    return events.filter((event) => eventTouchesDay(event.startDate, event.endDate, date))
  }

  const upcomingEvents = useMemo(
    () => [...events].sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [events],
  )

  const goToToday = () => {
    const date = new Date()
    date.setDate(1)
    date.setHours(0, 0, 0, 0)
    setCursor(date)
  }
  const goToPreviousMonth = () => setCursor((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))
  const goToNextMonth = () => setCursor((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))

  return (
    <PageTransition>
      <PageContainer width="wide">
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-title font-medium text-slate-dark">Calendário</h1>
            <p className="text-sm text-slate-mid">
              Feriados, recessos, etapas, prazos, festas e reuniões da escola.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex overflow-hidden rounded-lg border-soft border-chalk-dust">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  'flex h-9 items-center gap-1.5 px-3 text-sm font-medium transition-colors',
                  viewMode === 'grid'
                    ? 'bg-chalkboard text-white'
                    : 'cursor-pointer bg-white text-slate-mid hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                )}
              >
                <HiOutlineSquares2X2 className="h-4 w-4" />
                Grade
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={cn(
                  'flex h-9 items-center gap-1.5 px-3 text-sm font-medium transition-colors',
                  viewMode === 'list'
                    ? 'bg-chalkboard text-white'
                    : 'cursor-pointer bg-white text-slate-mid hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                )}
              >
                <HiOutlineQueueList className="h-4 w-4" />
                Lista
              </button>
            </div>
            {canManageSchoolCalendar && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<HiOutlineFlag className="h-4 w-4" />}
                onClick={() => setImportTab('holidays')}
              >
                Feriados nacionais
              </Button>
            )}
            {canManageSchoolCalendar && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<HiOutlineArrowUpTray className="h-4 w-4" />}
                onClick={() => setImportTab('spreadsheet')}
              >
                Importar feriados e recessos
              </Button>
            )}
            {canCreate && (
              <Button size="sm" onClick={() => navigate('/calendario/novo')}>
                Novo evento
              </Button>
            )}
          </div>
        </header>

        {viewMode === 'grid' && (
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goToPreviousMonth}
                aria-label="Mês anterior"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                <HiOutlineChevronLeft className="h-5 w-5" />
              </button>
              <p className="min-w-40 text-center text-base font-medium text-slate-dark">
                {MONTH_LABELS[month]} {year}
              </p>
              <button
                type="button"
                onClick={goToNextMonth}
                aria-label="Próximo mês"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                <HiOutlineChevronRight className="h-5 w-5" />
              </button>
            </div>
            <Button variant="secondary" size="sm" onClick={goToToday}>
              Hoje
            </Button>
          </div>
        )}

        {eventsQuery.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando o calendário" />
          </div>
        ) : eventsQuery.isError ? (
          <EmptyState
            icon={<HiOutlineCalendarDays />}
            title="Não foi possível carregar o calendário"
            description={eventsQuery.error instanceof ApiError ? eventsQuery.error.message : undefined}
            action={
              <Button size="sm" onClick={() => eventsQuery.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : viewMode === 'grid' ? (
          <div className="overflow-hidden rounded-xl border-soft border-chalk-dust bg-white">
            <div className="grid grid-cols-7 border-b border-chalk-dust">
              {WEEKDAY_LABELS.map((label) => (
                <div
                  key={label}
                  className="px-2 py-2 text-center text-xs font-medium tracking-wide text-slate-soft uppercase"
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {grid.map(({ date, isCurrentMonth, isToday }) => {
                const dayEvents = eventsForDay(date)
                const visibleEvents = dayEvents.slice(0, MAX_EVENTS_PER_DAY)
                const overflowCount = dayEvents.length - visibleEvents.length
                const hasDetail = dayEvents.length > 0
                return (
                  <button
                    key={date.toISOString()}
                    type="button"
                    onClick={() => hasDetail && setSelectedDay(date)}
                    title={dayTooltip(dayEvents)}
                    className={cn(
                      'flex min-h-24 cursor-pointer flex-col items-start gap-1 border-b border-r border-chalk-dust p-2 text-left transition-colors last:border-r-0 sm:min-h-28',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                      isCurrentMonth ? 'bg-white hover:bg-chalkboard-bg' : 'bg-chalk/60 text-slate-muted',
                      !hasDetail && 'cursor-default',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-sm',
                        isToday
                          ? 'bg-chalkboard font-medium text-white'
                          : isCurrentMonth
                            ? 'text-slate-dark'
                            : 'text-slate-muted',
                      )}
                    >
                      {date.getDate()}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="flex w-full flex-col gap-0.5">
                        {visibleEvents.map((event) => {
                          // Cor E ícone do tipo no próprio registro — os mesmos
                          // da legenda, não só a cor.
                          const Icon = CALENDAR_EVENT_CATEGORY_ICONS[event.category]
                          return (
                            <span
                              key={event.id}
                              title={eventTooltip(event)}
                              className={cn(
                                'flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-2xs leading-tight font-medium',
                                CALENDAR_EVENT_CATEGORY_BADGE_CLASSES[event.category],
                              )}
                            >
                              <Icon className="h-3 w-3 shrink-0" aria-hidden />
                              <span className="truncate">{event.title}</span>
                            </span>
                          )
                        })}
                        {overflowCount > 0 && (
                          <span
                            title={`+${overflowCount} evento(s) neste dia — toque para ver todos`}
                            className="w-full truncate rounded bg-chalk-dust/70 px-1 py-0.5 text-left text-2xs font-medium text-slate-mid"
                          >
                            +{overflowCount}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ) : upcomingEvents.length === 0 ? (
          <EmptyState
            icon={<HiOutlineCalendarDays />}
            title="Nenhum evento nos próximos meses"
            description="Quando um evento for criado, ele aparece aqui em ordem cronológica."
          />
        ) : (
          <div className="rounded-xl border-soft border-chalk-dust bg-white p-2">
            <ul className="flex flex-col divide-y divide-chalk-dust">
              {upcomingEvents.map((event) => (
                <li key={event.id}>
                  <div className="px-3 pt-2 text-xs font-medium text-slate-soft uppercase">
                    {dayHeading(parseDateOnly(event.startDate))}
                  </div>
                  <EventListRow event={event} onClick={() => setSelectedEvent(event)} />
                </li>
              ))}
            </ul>
          </div>
        )}

        <CalendarLegend />

        <Modal
          isOpen={selectedDay !== null}
          onClose={() => setSelectedDay(null)}
          title={selectedDay ? selectedDay.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }) : ''}
          icon={<HiOutlineCalendarDays />}
        >
          <ul className="flex flex-col divide-y divide-chalk-dust">
            {selectedDay &&
              eventsForDay(selectedDay).map((event) => (
                <li key={event.id}>
                  <EventListRow
                    event={event}
                    onClick={() => {
                      setSelectedEvent(event)
                      setSelectedDay(null)
                    }}
                  />
                </li>
              ))}
          </ul>
        </Modal>

        <Modal
          isOpen={selectedEvent !== null}
          onClose={() => setSelectedEvent(null)}
          title={selectedEvent?.title}
          icon={<HiOutlineCalendarDays />}
          footer={
            selectedEvent &&
            canModify(selectedEvent) && (
              <div className="flex justify-end gap-2">
                <Button
                  variant="danger-outline"
                  size="sm"
                  leftIcon={<HiOutlineTrash className="h-4 w-4" />}
                  onClick={() => setDeletingEvent(selectedEvent)}
                >
                  Excluir
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
                  onClick={() => navigate(`/calendario/${selectedEvent.id}/editar`)}
                >
                  Editar
                </Button>
              </div>
            )
          }
        >
          {selectedEvent && (
            <div className="flex flex-col gap-4">
              <EventCategoryBadge category={selectedEvent.category} />
              <div>
                <p className="text-label font-medium text-slate-soft">Data</p>
                <p className="text-sm text-slate-dark">{formatEventPeriod(selectedEvent)}</p>
              </div>
              {selectedEvent.description && selectedEvent.description !== selectedEvent.title && (
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-label font-medium text-slate-soft">Descrição</p>
                    <SpeakButton text={selectedEvent.description} />
                  </div>
                  <p className="text-sm whitespace-pre-wrap text-slate-dark">
                    {selectedEvent.description}
                  </p>
                </div>
              )}
              <div>
                <p className="text-label font-medium text-slate-soft">Público-alvo</p>
                <p className="text-sm text-slate-dark">{audienceLabel(selectedEvent)}</p>
              </div>
              {selectedEvent.sourceType !== 'manual' && (
                <p className="text-xs text-slate-muted">
                  Gerado automaticamente a partir do Ciclo Letivo — para alterar a data, edite o
                  Ciclo Letivo ou as Etapas dele.
                </p>
              )}
            </div>
          )}
        </Modal>

        <ConfirmDialog
          isOpen={deletingEvent !== null}
          title="Excluir evento"
          description={`Tem certeza que quer excluir "${deletingEvent?.title}"? O evento some do calendário de todo mundo que o vê.`}
          confirmLabel="Excluir"
          tone="danger"
          isLoading={deleteMutation.isPending}
          onConfirm={() => deletingEvent && deleteMutation.mutate(deletingEvent.id)}
          onClose={() => setDeletingEvent(null)}
        />

        <CalendarImportModal
          isOpen={importTab !== null}
          initialTab={importTab ?? 'holidays'}
          holidaysYear={year}
          onClose={() => setImportTab(null)}
          onImported={() => queryClient.invalidateQueries({ queryKey: [CALENDAR_EVENTS_KEY] })}
        />
      </PageContainer>
    </PageTransition>
  )
}
