import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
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
import {
  listCalendarEvents,
  listMyCalendarEvents,
  toggleCalendarEventStatus,
  CALENDAR_EVENT_CATEGORY_LABELS,
  CALENDAR_EVENT_CATEGORY_ICONS,
  CALENDAR_EVENT_CATEGORY_DOT_CLASSES,
  CALENDAR_EVENT_CATEGORY_BADGE_CLASSES,
  type CalendarEvent,
} from '@/services/calendarEventsService'
import {
  buildMonthGrid,
  eventTouchesDay,
  toISODateOnly,
  MONTH_LABELS,
  WEEKDAY_LABELS,
} from '@/utils/calendarGrid'
import {
  listNationalHolidaysInRange,
  findHolidayOnDay,
  type NationalHoliday,
} from '@/utils/nationalHolidays'
import { formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'

const MAX_EVENTS_PER_DAY = 2
const LIST_VIEW_WINDOW_DAYS = 180
// Feriado nacional usa a cor de destaque do design system (pencil/dourado —
// a mesma do marco de desenvolvimento), não a de nenhuma categoria de
// evento: não é "Data importante" criada por alguém, é um dado do sistema.
const HOLIDAY_DOT_CLASS = 'bg-pencil-deep'
const HOLIDAY_BADGE_CLASS = 'bg-pencil-soft text-pencil-deep'
const CALENDAR_EVENTS_KEY = 'calendar-events'

type ViewMode = 'grid' | 'list'

type TimelineEntry =
  | { kind: 'event'; date: string; event: CalendarEvent }
  | { kind: 'holiday'; date: string; holiday: NationalHoliday }

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

// Constrói a partir dos componentes locais, não `new Date('YYYY-MM-DD')`
// (que interpreta a string como UTC meia-noite e volta um dia em fusos
// negativos como o do Brasil) — mesmo cuidado já aplicado em `formatDate`.
function parseDateOnly(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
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

// Etiqueta "Feriado nacional" com o mesmo peso visual do badge de
// categoria de evento (EventCategoryBadge), na cor de destaque do design
// system (pencil/dourado) — não a cor de nenhuma categoria de evento
// (feriado não é um evento criado por alguém, é dado do próprio sistema).
function HolidayBadge() {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        HOLIDAY_BADGE_CLASS,
      )}
    >
      <HiOutlineFlag className="h-3.5 w-3.5" />
      Feriado nacional
    </span>
  )
}

// Feriado nacional não é um CalendarEvent (não vem do backend, não é
// editável/excluível) — por isso uma linha própria, sem `onClick` nenhum,
// em vez de reaproveitar `EventListRow` com um evento "de mentira". Mesma
// estrutura visual de EventListRow (bolinha colorida + título), pra ficar
// no mesmo nível de destaque dos eventos de verdade na lista.
function HolidayListRow({ holiday }: { holiday: NationalHoliday }) {
  return (
    <div className="flex w-full items-start gap-3 px-3 py-2.5">
      <span
        className={cn(
          'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
          HOLIDAY_DOT_CLASS,
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-dark">{holiday.name}</p>
        <p className="text-xs text-slate-muted">Feriado nacional</p>
      </div>
    </div>
  )
}

function EventListRow({ event, onClick }: { event: CalendarEvent; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard"
    >
      <span
        className={cn(
          'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
          CALENDAR_EVENT_CATEGORY_DOT_CLASSES[event.category],
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-dark">{event.title}</p>
        <p className="text-xs text-slate-muted">{formatEventPeriod(event)}</p>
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

  // Calculado localmente (nenhuma chamada à API) — funciona até offline, e
  // vale pros 4 perfis igualmente, sem RBAC nenhum: é informação pública,
  // não um dado da escola.
  const nationalHolidays = useMemo(
    () => listNationalHolidaysInRange(rangeStart, rangeEnd),
    [rangeStart, rangeEnd],
  )

  const canCreate =
    user?.role === 'teacher' || user?.role === 'coordinator' || user?.role === 'principal'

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

  const selectedDayHoliday = selectedDay
    ? findHolidayOnDay(nationalHolidays, toISODateOnly(selectedDay))
    : undefined

  // Visão Lista: eventos e feriados juntos, em ordem cronológica — a lista é
  // "a mesma informação da grade, só num formato alternativo", então
  // excluir feriados dela ficaria inconsistente com a grade mostrando eles.
  const upcomingItems = useMemo<TimelineEntry[]>(() => {
    const eventItems: TimelineEntry[] = events.map((event) => ({
      kind: 'event',
      date: event.startDate,
      event,
    }))
    const holidayItems: TimelineEntry[] = nationalHolidays.map((holiday) => ({
      kind: 'holiday',
      date: holiday.date,
      holiday,
    }))
    return [...eventItems, ...holidayItems].sort((a, b) => a.date.localeCompare(b.date))
  }, [events, nationalHolidays])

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
            <p className="text-sm text-slate-mid">Prazos, festas, reuniões e datas importantes.</p>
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
                const holiday = findHolidayOnDay(nationalHolidays, toISODateOnly(date))
                const hasDetail = dayEvents.length > 0 || Boolean(holiday)
                return (
                  <button
                    key={date.toISOString()}
                    type="button"
                    onClick={() => hasDetail && setSelectedDay(date)}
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
                    {holiday && (
                      <span
                        title={holiday.name}
                        className={cn(
                          'flex w-full items-center gap-1 truncate rounded px-1 py-0.5 text-left text-2xs leading-tight font-medium',
                          HOLIDAY_BADGE_CLASS,
                        )}
                      >
                        <HiOutlineFlag className="h-3 w-3 shrink-0" />
                        {holiday.name}
                      </span>
                    )}
                    {dayEvents.length > 0 && (
                      <div className="flex w-full flex-col gap-0.5">
                        {visibleEvents.map((event) => (
                          <span
                            key={event.id}
                            title={event.title}
                            className={cn(
                              'w-full truncate rounded px-1 py-0.5 text-left text-2xs leading-tight font-medium',
                              CALENDAR_EVENT_CATEGORY_BADGE_CLASSES[event.category],
                            )}
                          >
                            {event.title}
                          </span>
                        ))}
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
        ) : upcomingItems.length === 0 ? (
          <EmptyState
            icon={<HiOutlineCalendarDays />}
            title="Nenhum evento nos próximos meses"
            description="Quando um evento for criado, ele aparece aqui em ordem cronológica."
          />
        ) : (
          <div className="rounded-xl border-soft border-chalk-dust bg-white p-2">
            <ul className="flex flex-col divide-y divide-chalk-dust">
              {upcomingItems.map((item) => (
                <li key={item.kind === 'event' ? item.event.id : `holiday-${item.date}`}>
                  <div className="px-3 pt-2 text-xs font-medium text-slate-soft uppercase">
                    {dayHeading(
                      item.kind === 'event' ? new Date(item.event.startDate) : parseDateOnly(item.date),
                    )}
                  </div>
                  {item.kind === 'event' ? (
                    <EventListRow event={item.event} onClick={() => setSelectedEvent(item.event)} />
                  ) : (
                    <HolidayListRow holiday={item.holiday} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <Modal
          isOpen={selectedDay !== null}
          onClose={() => setSelectedDay(null)}
          title={selectedDay ? selectedDay.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }) : ''}
          icon={<HiOutlineCalendarDays />}
        >
          {selectedDayHoliday && (
            <div className="mb-2 flex flex-col gap-1.5 border-b border-chalk-dust pb-3">
              <HolidayBadge />
              <p className="text-sm font-medium text-slate-dark">{selectedDayHoliday.name}</p>
            </div>
          )}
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
              {selectedEvent.description && (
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
                  Gerado automaticamente — para alterar, edite o Ciclo de Relatório ou o Ciclo
                  Letivo de origem.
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
      </PageContainer>
    </PageTransition>
  )
}
