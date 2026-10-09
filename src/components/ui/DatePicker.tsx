import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
} from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HiOutlineCalendarDays, HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import { InfoTooltip } from './InfoTooltip'

const WEEKDAY_LABELS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

export interface DatePickerProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: string
  tooltip?: string
  error?: string
  helperText?: string
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function isoOf(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`
}

function parseIso(value: string): { year: number; monthIndex: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return { year: Number(match[1]), monthIndex: Number(match[2]) - 1, day: Number(match[3]) }
}

// Mesma estratégia do `Select`: o <input type="date"> nativo continua sendo
// o campo real (recebe o `register` do react-hook-form, participa do form,
// é o que leitores de tela/testes enxergam), mas fica com `pointer-events:
// none` — quem o usuário vê e toca é o calendário próprio por cima. Sem
// isso, clicar no campo abriria o seletor de data nativo do navegador (sem
// estilo, o problema original).
function commitNativeValue(element: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(
  ({ label, tooltip, error, helperText, className, id, disabled, ...props }, forwardedRef) => {
    const generatedId = useId()
    const fieldId = id ?? generatedId
    const errorId = `${fieldId}-error`

    const nativeRef = useRef<HTMLInputElement | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false))
    const [currentValue, setCurrentValue] = useState('')
    const [visibleMonth, setVisibleMonth] = useState(() => {
      const today = new Date()
      return { year: today.getFullYear(), monthIndex: today.getMonth() }
    })

    // Sem lista de dependências de propósito: precisa reler o DOM a cada
    // render porque o reset() do react-hook-form escreve direto no input
    // sem emitir evento — mesmo padrão já usado no `Select`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
      const domValue = nativeRef.current?.value ?? ''
      if (domValue !== currentValue) {
        setCurrentValue(domValue)
        const parsed = parseIso(domValue)
        if (parsed) setVisibleMonth({ year: parsed.year, monthIndex: parsed.monthIndex })
      }
    })

    const setRefs = useCallback(
      (element: HTMLInputElement | null) => {
        nativeRef.current = element
        if (typeof forwardedRef === 'function') forwardedRef(element)
        else if (forwardedRef) forwardedRef.current = element
      },
      [forwardedRef],
    )

    const choose = useCallback((year: number, monthIndex: number, day: number) => {
      const value = isoOf(year, monthIndex, day)
      if (nativeRef.current) {
        commitNativeValue(nativeRef.current, value)
        setCurrentValue(value)
      }
      setIsOpen(false)
    }, [])

    const openCalendar = () => {
      if (disabled) return
      const parsed = parseIso(currentValue)
      if (parsed) setVisibleMonth({ year: parsed.year, monthIndex: parsed.monthIndex })
      setIsOpen(true)
    }

    const selected = parseIso(currentValue)
    const daysInMonth = new Date(visibleMonth.year, visibleMonth.monthIndex + 1, 0).getDate()
    const startWeekday = new Date(visibleMonth.year, visibleMonth.monthIndex, 1).getDay()
    const leadingBlanks = Array.from({ length: startWeekday }, () => null)
    const days = [...leadingBlanks, ...Array.from({ length: daysInMonth }, (_, index) => index + 1)]

    function changeMonth(delta: number) {
      setVisibleMonth(({ year, monthIndex }) => {
        const total = year * 12 + monthIndex + delta
        return { year: Math.floor(total / 12), monthIndex: ((total % 12) + 12) % 12 }
      })
    }

    const field = (
      <div ref={containerRef} className="relative">
        <input
          ref={setRefs}
          id={fieldId}
          type="date"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          tabIndex={-1}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          {...props}
        />

        <button
          type="button"
          disabled={disabled}
          onClick={() => (isOpen ? setIsOpen(false) : openCalendar())}
          className={cn(
            'flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg border-soft bg-white px-3.5 text-left text-sm text-slate-dark transition-colors',
            'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
            isOpen ? 'border-chalkboard-light ring-2 ring-chalkboard-bg' : 'border-chalk-dust hover:border-chalkboard-light',
            disabled && 'cursor-not-allowed opacity-60',
            error && !isOpen && 'border-crayon-red',
            className,
          )}
        >
          <HiOutlineCalendarDays className="h-4 w-4 shrink-0 text-slate-soft" />
          <span className={cn('flex-1 truncate', !selected && 'text-slate-muted')}>
            {selected ? formatDate(currentValue) : 'Selecionar data'}
          </span>
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              className="absolute z-30 mt-1.5 w-72 rounded-lg border-soft border-chalk-dust bg-white p-3 shadow-soft"
            >
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() => changeMonth(-1)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <HiOutlineChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm font-medium text-slate-dark">
                  {MONTH_LABELS[visibleMonth.monthIndex]} {visibleMonth.year}
                </span>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() => changeMonth(1)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <HiOutlineChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAY_LABELS.map((weekday, index) => (
                  <span key={index} className="text-xs text-slate-muted">
                    {weekday}
                  </span>
                ))}
                {days.map((day, index) => {
                  if (day === null) return <span key={`blank-${index}`} />
                  const isSelected =
                    Boolean(selected) &&
                    selected?.year === visibleMonth.year &&
                    selected?.monthIndex === visibleMonth.monthIndex &&
                    selected?.day === day
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => choose(visibleMonth.year, visibleMonth.monthIndex, day)}
                      className={cn(
                        'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-sm transition-colors',
                        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
                        isSelected
                          ? 'bg-chalkboard font-medium text-white'
                          : 'text-slate-dark hover:bg-chalkboard-bg',
                      )}
                    >
                      {day}
                    </button>
                  )
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <div className="flex items-center gap-1.5">
            <label htmlFor={fieldId} className="text-label font-medium text-slate-soft">
              {label}
            </label>
            {tooltip && <InfoTooltip text={tooltip} label={`Mais informações sobre ${label}`} />}
          </div>
        )}
        {field}
        <p id={errorId} className={cn('min-h-4 text-xs', error ? 'text-crayon-red' : 'text-slate-muted')}>
          {error ?? helperText ?? ''}
        </p>
      </div>
    )
  },
)

DatePicker.displayName = 'DatePicker'
