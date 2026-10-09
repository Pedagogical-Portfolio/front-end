import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { HiOutlineArrowDownTray, HiOutlineFlag } from 'react-icons/hi2'
import { Button, Checkbox, Modal, PencilLoader, Select, Spinner, Tabs } from '@/components/ui'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  previewSchoolCalendarImport,
  previewNationalHolidays,
  confirmSchoolCalendarImport,
  downloadSchoolCalendarImportTemplate,
  type ImportEventPreviewRow,
  type ImportRowError,
  type SchoolCalendarImportPreview,
} from '@/services/schoolCalendarService'
import { CALENDAR_EVENT_CATEGORY_DOT_CLASSES } from '@/services/calendarEventsService'
import { formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'

export type CalendarImportTab = 'holidays' | 'spreadsheet'

export interface CalendarImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImported: () => void
  initialTab?: CalendarImportTab
  // Ano sugerido na aba "Feriados padrão" (o mês exibido no calendário).
  holidaysYear?: number
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

function eventKey(event: ImportEventPreviewRow): string {
  return `${event.category}|${event.startDate}|${event.endDate}`
}

function formatPeriod(event: ImportEventPreviewRow): string {
  return event.endDate !== event.startDate
    ? `${formatDate(event.startDate)} até ${formatDate(event.endDate)}`
    : formatDate(event.startDate)
}

function CategoryDot({ event }: { event: ImportEventPreviewRow }) {
  return (
    <span
      aria-hidden
      className={cn('h-2.5 w-2.5 shrink-0 rounded-full', CALENDAR_EVENT_CATEGORY_DOT_CLASSES[event.category])}
    />
  )
}

// Painel "Resumo" + erros — o mesmo nas duas abas: as duas desembocam na
// mesma etapa de revisão antes de gravar qualquer coisa.
function ReviewSummary({
  newLabel,
  newCount,
  alreadyRegisteredCount,
  rowErrors,
}: {
  newLabel: string
  newCount: number
  alreadyRegisteredCount: number
  rowErrors: ImportRowError[]
}) {
  return (
    <div className="flex-1 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
      <p className="text-label font-medium text-slate-soft">Resumo</p>
      <dl className="mt-2 flex flex-col gap-1 text-sm text-slate-dark">
        <div className="flex justify-between">
          <dt className="text-slate-mid">{newLabel}</dt>
          <dd>{newCount}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-mid">Já cadastrados (serão ignorados)</dt>
          <dd>{alreadyRegisteredCount}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-mid">Com problema</dt>
          <dd>{rowErrors.length}</dd>
        </div>
      </dl>

      {rowErrors.length > 0 && (
        <div className="mt-3 max-h-40 overflow-y-auto rounded-lg border-soft border-crayon-red bg-crayon-red-bg p-2">
          <ul className="flex flex-col gap-1">
            {rowErrors.map((rowErr) => (
              <li key={`${rowErr.field}-${rowErr.issue}`} className="text-2xs text-crayon-red">
                {rowErr.field}: {rowErr.issue}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Uma tela só pra tudo que entra no calendário letivo em lote: a lista fixa
// de feriados nacionais (revisada a cada ano) e a planilha. Nas duas abas a
// pessoa VÊ o que vai entrar antes de gravar, e a gravação é a mesma
// (confirmSchoolCalendarImport → dedupe no backend). Etapas nunca entram
// aqui — são do Ciclo Letivo (/academic-years/:id).
export function CalendarImportModal({
  isOpen,
  onClose,
  onImported,
  initialTab = 'spreadsheet',
  holidaysYear = new Date().getFullYear(),
}: CalendarImportModalProps) {
  const { showToast } = useToast()
  const [tab, setTab] = useState<CalendarImportTab>(initialTab)
  const [file, setFile] = useState<File | null>(null)
  const [year, setYear] = useState(holidaysYear)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const templateYear = new Date().getFullYear()

  const previewMutation = useMutation({ mutationFn: previewSchoolCalendarImport })
  const holidaysQuery = useQuery({
    queryKey: ['national-holidays-preview', year],
    queryFn: () => previewNationalHolidays(year),
    enabled: isOpen && tab === 'holidays',
  })
  const confirmMutation = useMutation({
    mutationFn: confirmSchoolCalendarImport,
    onSuccess: (result) => {
      const skipped =
        result.eventsSkipped > 0 ? ` ${result.eventsSkipped} já estava(m) cadastrado(s).` : ''
      showToast({
        message:
          result.eventsImported > 0
            ? `${result.eventsImported} evento(s) adicionado(s) ao calendário.${skipped}`
            : `Nenhum evento novo para adicionar.${skipped}`,
        variant: 'success',
      })
      onImported()
      onClose()
    },
  })
  const spreadsheetPreview: SchoolCalendarImportPreview | undefined = previewMutation.data
  const holidays = holidaysQuery.data

  useEffect(() => {
    if (!isOpen) return
    setTab(initialTab)
    setYear(holidaysYear)
    setFile(null)
    previewMutation.reset()
    confirmMutation.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  // Feriados de lei vêm marcados; pontos facultativos (Carnaval, Corpus
  // Christi), desmarcados — cada escola decide se fecha.
  useEffect(() => {
    if (!holidays) return
    setSelectedKeys(new Set(holidays.events.filter((event) => !event.optional).map(eventKey)))
  }, [holidays])

  const selectedHolidays = useMemo(
    () => (holidays?.events ?? []).filter((event) => selectedKeys.has(eventKey(event))),
    [holidays, selectedKeys],
  )

  function toggleHoliday(key: string) {
    setSelectedKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const eventsToConfirm: ImportEventPreviewRow[] =
    tab === 'holidays' ? selectedHolidays : (spreadsheetPreview?.events ?? [])
  const canConfirm =
    tab === 'holidays' ? selectedHolidays.length > 0 : Boolean(spreadsheetPreview)

  function handleConfirm() {
    confirmMutation.mutate({
      events: eventsToConfirm.map((event) => ({
        startDate: event.startDate,
        endDate: event.endDate,
        category: event.category,
        description: event.description ?? undefined,
      })),
    })
  }

  const yearOptions = (holidays?.availableYears ?? [year]).map((value) => ({
    value: String(value),
    label: String(value),
  }))

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Feriados e recessos"
      icon={<HiOutlineFlag />}
      className="max-w-4xl"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} isLoading={confirmMutation.isPending} disabled={!canConfirm}>
            Confirmar e salvar
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <Tabs
          tabs={[
            { key: 'holidays', label: 'Feriados padrão' },
            { key: 'spreadsheet', label: 'Importar planilha' },
          ]}
          activeKey={tab}
          onChange={(key) => setTab(key as CalendarImportTab)}
        />

        {tab === 'holidays' ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
              <p className="max-w-xl text-xs text-slate-mid">
                Lista fixa de feriados nacionais, revisada a cada ano. Marque o que deve entrar no
                calendário da escola — pontos facultativos (Carnaval, Corpus Christi) vêm
                desmarcados. Nada é salvo até você confirmar.
              </p>
              <div className="w-32">
                <Select
                  label="Ano"
                  options={yearOptions}
                  value={String(year)}
                  onChange={(event) => setYear(Number(event.target.value))}
                />
              </div>
            </div>

            {holidaysQuery.isLoading ? (
              <div className="flex justify-center py-6">
                <PencilLoader label="Carregando os feriados" />
              </div>
            ) : holidaysQuery.isError ? (
              <p className="text-xs text-crayon-red">
                {errorMessage(holidaysQuery.error, 'Não foi possível carregar os feriados.')}
              </p>
            ) : holidays ? (
              <div className="flex gap-4">
                <div className="flex flex-[2] flex-col rounded-lg border-soft border-chalk-dust bg-white">
                  <p className="border-b border-chalk-dust px-3 py-2 text-label font-medium text-slate-soft">
                    Feriados de {holidays.year} ({selectedHolidays.length} de {holidays.events.length}{' '}
                    novos marcados)
                  </p>
                  <ul className="max-h-72 divide-y divide-chalk-dust overflow-y-auto">
                    {holidays.events.map((event) => (
                      <li key={eventKey(event)} className="flex items-start gap-2 px-3 py-2">
                        <span className="mt-1.5">
                          <CategoryDot event={event} />
                        </span>
                        <Checkbox
                          label={event.description ?? event.categoryLabel}
                          description={`${formatPeriod(event)} · ${event.categoryLabel}`}
                          checked={selectedKeys.has(eventKey(event))}
                          onChange={() => toggleHoliday(eventKey(event))}
                        />
                      </li>
                    ))}
                    {holidays.alreadyRegistered.map((event) => (
                      <li key={`registered-${eventKey(event)}`} className="flex items-start gap-2 bg-chalk px-3 py-2">
                        <span className="mt-1.5">
                          <CategoryDot event={event} />
                        </span>
                        <Checkbox
                          label={event.description ?? event.categoryLabel}
                          description={`${formatPeriod(event)} · ${event.categoryLabel}`}
                          checked
                          disabled
                          readOnly
                        />
                        <span className="ml-auto shrink-0 rounded-full border-soft border-chalk-dust bg-white px-2 py-0.5 text-2xs font-medium text-slate-mid">
                          Já cadastrado
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <ReviewSummary
                  newLabel="Marcados para adicionar"
                  newCount={selectedHolidays.length}
                  alreadyRegisteredCount={holidays.alreadyRegistered.length}
                  rowErrors={holidays.rowErrors}
                />
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className="rounded-lg border-soft border-chalk-dust bg-chalk p-3">
              <p className="text-label font-medium text-slate-soft">Formato da planilha</p>
              <p className="mt-1 text-xs text-slate-mid">
                Uma aba <strong className="text-slate-dark">Eventos</strong>: feriados, recessos,
                férias etc. O modelo já vem com os feriados nacionais de {templateYear} — é só
                acrescentar os municipais, recessos e férias. O que já estiver cadastrado no
                calendário é ignorado, nunca duplicado. Etapas do ciclo letivo não entram aqui — são
                configuradas em Ciclo Letivo.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2"
                leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
                onClick={() => void downloadSchoolCalendarImportTemplate(templateYear)}
              >
                Baixar modelo {templateYear}
              </Button>
            </div>

            <div className="flex flex-col gap-2 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
              <label htmlFor="school-calendar-import-file" className="text-label font-medium text-slate-soft">
                Planilha (.xlsx)
              </label>
              <input
                id="school-calendar-import-file"
                type="file"
                accept=".xlsx"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null)
                  previewMutation.reset()
                }}
                className="cursor-pointer rounded-lg border-soft border-slate-mid bg-white px-3 py-2 text-sm text-slate-dark"
              />
              <Button
                onClick={() => file && previewMutation.mutate(file)}
                disabled={!file || previewMutation.isPending}
                isLoading={previewMutation.isPending}
              >
                Processar planilha
              </Button>
              {previewMutation.isPending && (
                <div className="flex items-center gap-2 text-xs text-slate-mid">
                  <Spinner size="sm" />
                  Enviando e processando a planilha...
                </div>
              )}
              {previewMutation.isError && (
                <p className="text-xs text-crayon-red">
                  {errorMessage(previewMutation.error, 'Não foi possível processar a planilha.')}
                </p>
              )}
            </div>

            {spreadsheetPreview && (
              <div className="flex gap-4">
                <div className="flex flex-[2] flex-col rounded-lg border-soft border-chalk-dust bg-white">
                  <p className="border-b border-chalk-dust px-3 py-2 text-label font-medium text-slate-soft">
                    Eventos novos ({spreadsheetPreview.events.length})
                  </p>
                  <div className="h-56 overflow-y-auto">
                    {spreadsheetPreview.events.length === 0 ? (
                      <p className="p-3 text-sm text-slate-mid">Nenhum evento novo na planilha.</p>
                    ) : (
                      <ul className="divide-y divide-chalk-dust">
                        {spreadsheetPreview.events.map((event, index) => (
                          <li
                            key={`${event.startDate}-${event.category}-${index}`}
                            className="flex flex-col gap-0.5 px-3 py-2 text-sm"
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-2 font-medium text-slate-dark">
                                <CategoryDot event={event} />
                                {event.categoryLabel}
                              </span>
                              <span className="shrink-0 text-xs text-slate-mid">{formatPeriod(event)}</span>
                            </span>
                            {event.description && (
                              <span className="text-xs text-slate-mid">{event.description}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <ReviewSummary
                  newLabel="Eventos novos"
                  newCount={spreadsheetPreview.events.length}
                  alreadyRegisteredCount={spreadsheetPreview.alreadyRegistered.length}
                  rowErrors={spreadsheetPreview.rowErrors}
                />
              </div>
            )}
          </>
        )}

        {confirmMutation.isError && (
          <p className="text-xs text-crayon-red">
            {errorMessage(confirmMutation.error, 'Não foi possível confirmar a importação.')}
          </p>
        )}
      </div>
    </Modal>
  )
}
