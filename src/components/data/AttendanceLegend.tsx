import {
  CALENDAR_EVENT_CATEGORY_LABELS,
  type CalendarEventCategory,
} from '@/services/calendarEventsService'
import type { DayAttendanceStatus } from '@/services/attendanceService'
import { cn } from '@/utils/cn'
import { CalendarCategorySwatch } from './CalendarCategorySwatch'
import { LegendSwatch, LegendTable, type LegendTableItem } from './LegendTable'

// Tipos do calendário que mudam o dia na Frequência — mesma cor do chip no
// Calendário, pra a pessoa reconhecer de uma tela pra outra.
const DAY_CATEGORIES: CalendarEventCategory[] = [
  'national_holiday',
  'municipal_holiday',
  'recess',
  'school_break',
  'extra_school_day',
]

export function AttendanceStatusMark({
  status,
  onColor = false,
}: {
  status: DayAttendanceStatus
  // Sobre um dia pintado (feriado vermelho, férias verde...) o ponto
  // verde/dourado sumiria — usa branco/amarelo lápis.
  onColor?: boolean
}) {
  if (!status) return <span className="h-1.5 w-1.5" aria-hidden />
  return (
    <span
      aria-hidden
      className={cn(
        'h-1.5 w-1.5 rounded-full',
        status === 'complete' && (onColor ? 'bg-white' : 'bg-chalkboard'),
        status === 'partial' && (onColor ? 'bg-pencil' : 'bg-pencil-deep'),
        status === 'pending' && (onColor ? 'border border-white' : 'border border-pencil-deep'),
      )}
    />
  )
}

const SYMBOL_SWATCH = 'border-chalk-dust bg-white'

// Legenda em tabela compacta (título centralizado, itens lado a lado com
// separador), mesma estrutura da legenda do Calendário (LegendTable). Os
// tipos de dia usam o mesmo quadradinho de cor + ícone do Calendário
// (CalendarCategorySwatch), lido dos mapas únicos de calendarEventsService.
export function AttendanceLegend({ showCellSymbols = false }: { showCellSymbols?: boolean }) {
  const items: LegendTableItem[] = [
    ...(showCellSymbols
      ? [
          {
            key: 'present',
            label: 'Presente',
            swatch: <LegendSwatch className={cn(SYMBOL_SWATCH, 'font-medium text-chalkboard')}>✓</LegendSwatch>,
          },
          {
            key: 'absent',
            label: 'Falta',
            swatch: <LegendSwatch className={cn(SYMBOL_SWATCH, 'font-medium text-crayon-red')}>✕</LegendSwatch>,
          },
          {
            key: 'no-record',
            label: 'Sem registro em dia letivo',
            swatch: <LegendSwatch className={cn(SYMBOL_SWATCH, 'text-pencil-deep')}>●</LegendSwatch>,
          },
          {
            key: 'no-class',
            label: 'Sem aula ou data futura',
            swatch: <LegendSwatch className={cn(SYMBOL_SWATCH, 'text-slate-mid')}>·</LegendSwatch>,
          },
        ]
      : []),
    ...DAY_CATEGORIES.map((category) => ({
      key: category,
      label: CALENDAR_EVENT_CATEGORY_LABELS[category],
      swatch: <CalendarCategorySwatch category={category} />,
    })),
    {
      key: 'weekend',
      label: 'Fim de semana',
      swatch: <LegendSwatch className="border-chalk-dust bg-chalk" />,
    },
    ...(['complete', 'partial', 'pending'] as const).map((status) => ({
      key: status,
      label: { complete: 'Chamada completa', partial: 'Chamada incompleta', pending: 'Chamada pendente' }[status],
      swatch: (
        <LegendSwatch className={SYMBOL_SWATCH}>
          <AttendanceStatusMark status={status} />
        </LegendSwatch>
      ),
    })),
  ]
  return <LegendTable ariaLabel="Legenda da frequência" items={items} />
}
