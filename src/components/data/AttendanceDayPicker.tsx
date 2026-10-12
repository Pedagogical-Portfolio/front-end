import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineCalendarDays, HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { Modal, PencilLoader, Tooltip } from '@/components/ui'
import { getMonthlyAttendance } from '@/services/attendanceService'
import { attendanceDayClasses, describeDay } from '@/utils/attendanceDays'
import { AttendanceLegend, AttendanceStatusMark } from './AttendanceLegend'
import { buildMonthGrid, toISODateOnly, MONTH_LABELS, WEEKDAY_LABELS } from '@/utils/calendarGrid'
import { cn } from '@/utils/cn'

export interface AttendanceDayPickerProps {
  isOpen: boolean
  onClose: () => void
  classroomId: string
  selectedDate: Date
  todayIso: string
  onSelect: (date: Date) => void
}

// Dias pintados com a classificação do backend; nenhuma regra de dia letivo calculada aqui.
export function AttendanceDayPicker({
  isOpen,
  onClose,
  classroomId,
  selectedDate,
  todayIso,
  onSelect,
}: AttendanceDayPickerProps) {
  const [month, setMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  )

  useEffect(() => {
    if (isOpen) setMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1))
  }, [isOpen, selectedDate])

  const year = month.getFullYear()
  const monthIndex = month.getMonth()

  const monthlyQuery = useQuery({
    queryKey: ['attendance-monthly', classroomId, year, monthIndex + 1],
    queryFn: () => getMonthlyAttendance(classroomId, year, monthIndex + 1),
    enabled: isOpen && Boolean(classroomId),
  })
  const daysByDate = useMemo(
    () => new Map((monthlyQuery.data?.days ?? []).map((day) => [day.date, day])),
    [monthlyQuery.data],
  )
  const grid = useMemo(() => buildMonthGrid(year, monthIndex), [year, monthIndex])
  const selectedIso = toISODateOnly(selectedDate)

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Escolher dia" icon={<HiOutlineCalendarDays />}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
            aria-label="Mês anterior"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard"
          >
            <HiOutlineChevronLeft className="h-5 w-5" />
          </button>
          <p className="text-sm font-medium text-slate-dark">
            {MONTH_LABELS[monthIndex]} {year}
          </p>
          <button
            type="button"
            onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
            aria-label="Próximo mês"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard"
          >
            <HiOutlineChevronRight className="h-5 w-5" />
          </button>
        </div>

        {monthlyQuery.isLoading ? (
          <div className="flex justify-center py-6">
            <PencilLoader label="Carregando o mês" />
          </div>
        ) : monthlyQuery.isError ? (
          <p className="py-6 text-center text-sm text-crayon-red">
            Não foi possível carregar os dias deste mês.
          </p>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAY_LABELS.map((label) => (
              <span key={label} className="py-1 text-center text-2xs font-medium text-slate-soft uppercase">
                {label}
              </span>
            ))}
            {grid.map(({ date, isCurrentMonth }) => {
              const dayIso = toISODateOnly(date)
              const day = daysByDate.get(dayIso)
              if (!isCurrentMonth || !day) {
                return <span key={dayIso} aria-hidden className="h-11" />
              }
              const isFuture = dayIso > todayIso
              const description = describeDay(day)
              const { classes, isColored } = attendanceDayClasses(day)
              const dayButton = (
                <button
                  key={dayIso}
                  type="button"
                  disabled={isFuture}
                  aria-label={`${date.getDate()} de ${MONTH_LABELS[monthIndex]}${description ? ` — ${description}` : ''}`}
                  aria-current={dayIso === selectedIso ? 'date' : undefined}
                  onClick={() => {
                    onSelect(date)
                    onClose()
                  }}
                  className={cn(
                    'flex h-11 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border-soft text-sm transition-colors',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
                    classes,
                    isColored ? 'hover:opacity-90' : 'hover:bg-chalkboard-bg',
                    dayIso === selectedIso && 'font-medium outline outline-2 outline-offset-2 outline-slate-dark',
                    isFuture && 'cursor-not-allowed opacity-40',
                  )}
                >
                  {date.getDate()}
                  <AttendanceStatusMark status={day.attendanceStatus} onColor={isColored} />
                </button>
              )
              return description ? (
                <Tooltip key={dayIso} content={description} focusable={false} className="flex">
                  {dayButton}
                </Tooltip>
              ) : (
                dayButton
              )
            })}
          </div>
        )}

        <AttendanceLegend />
      </div>
    </Modal>
  )
}
