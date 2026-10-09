import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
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
const VIEWPORT_MARGIN = 8
const POPOVER_GAP = 6
const ESTIMATED_POPOVER = { width: 288, height: 320 }

export interface DatePickerProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: string
  tooltip?: string
  error?: string
  helperText?: string
}

interface PopoverPosition {
  top: number
  left: number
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

function maskTypedDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

function isoFromTyped(masked: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(masked)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return null
  if (day < 1 || day > new Date(year, month, 0).getDate()) return null
  return isoOf(year, month - 1, day)
}

// Fixo na viewport, fora do container rolável do modal: abre para cima quando falta espaço embaixo.
function computePopoverPosition(anchor: DOMRect, popover: { width: number; height: number }): PopoverPosition {
  const spaceBelow = window.innerHeight - anchor.bottom - VIEWPORT_MARGIN
  const spaceAbove = anchor.top - VIEWPORT_MARGIN
  const openAbove = spaceBelow < popover.height + POPOVER_GAP && spaceAbove > spaceBelow
  const top = openAbove
    ? Math.max(VIEWPORT_MARGIN, anchor.top - POPOVER_GAP - popover.height)
    : anchor.bottom + POPOVER_GAP
  const maxLeft = window.innerWidth - popover.width - VIEWPORT_MARGIN
  const left = Math.max(VIEWPORT_MARGIN, Math.min(anchor.left, maxLeft))
  return { top, left }
}

// O <input type="date"> nativo continua sendo o campo real, sem pointer-events; o calendário próprio fica por cima.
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
    const fieldRef = useRef<HTMLDivElement | null>(null)
    const popoverRef = useRef<HTMLDivElement | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false), [
      popoverRef,
    ])
    const [currentValue, setCurrentValue] = useState('')
    const [typedText, setTypedText] = useState('')
    const [position, setPosition] = useState<PopoverPosition>({ top: 0, left: 0 })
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
        setTypedText(domValue ? formatDate(domValue) : '')
        const parsed = parseIso(domValue)
        if (parsed) setVisibleMonth({ year: parsed.year, monthIndex: parsed.monthIndex })
      }
    })

    const updatePosition = useCallback(() => {
      const anchor = fieldRef.current?.getBoundingClientRect()
      if (!anchor) return
      const popover = popoverRef.current
      setPosition(
        computePopoverPosition(anchor, {
          width: popover?.offsetWidth || ESTIMATED_POPOVER.width,
          height: popover?.offsetHeight || ESTIMATED_POPOVER.height,
        }),
      )
    }, [])

    useLayoutEffect(() => {
      if (!isOpen) return
      updatePosition()
      window.addEventListener('scroll', updatePosition, true)
      window.addEventListener('resize', updatePosition)
      return () => {
        window.removeEventListener('scroll', updatePosition, true)
        window.removeEventListener('resize', updatePosition)
      }
    }, [isOpen, visibleMonth, updatePosition])

    const setRefs = useCallback(
      (element: HTMLInputElement | null) => {
        nativeRef.current = element
        if (typeof forwardedRef === 'function') forwardedRef(element)
        else if (forwardedRef) forwardedRef.current = element
      },
      [forwardedRef],
    )

    const commit = useCallback((value: string) => {
      if (!nativeRef.current) return
      commitNativeValue(nativeRef.current, value)
      setCurrentValue(value)
      setTypedText(value ? formatDate(value) : '')
      const parsed = parseIso(value)
      if (parsed) setVisibleMonth({ year: parsed.year, monthIndex: parsed.monthIndex })
    }, [])

    const choose = (year: number, monthIndex: number, day: number) => {
      commit(isoOf(year, monthIndex, day))
      setIsOpen(false)
    }

    const openCalendar = () => {
      if (disabled) return
      const parsed = parseIso(currentValue)
      if (parsed) setVisibleMonth({ year: parsed.year, monthIndex: parsed.monthIndex })
      setIsOpen(true)
    }

    const handleTyping = (event: ChangeEvent<HTMLInputElement>) => {
      const masked = maskTypedDate(event.target.value)
      setTypedText(masked)
      if (masked === '') {
        commit('')
        return
      }
      const iso = isoFromTyped(masked)
      if (iso) commit(iso)
    }

    const handleTypingBlur = () => {
      if (typedText === '') return
      if (!isoFromTyped(typedText)) setTypedText(currentValue ? formatDate(currentValue) : '')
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

    const calendar = (
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={popoverRef}
            role="dialog"
            aria-label={label ? `Calendário — ${label}` : 'Calendário'}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            style={{ top: position.top, left: position.left }}
            className="fixed z-50 w-72 rounded-lg border-soft border-chalk-dust bg-white p-3 shadow-soft"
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
    )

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

        <div
          ref={fieldRef}
          className={cn(
            'flex h-11 w-full items-center gap-2 rounded-lg border-soft bg-white pr-3.5 text-sm text-slate-dark transition-colors',
            'focus-within:border-chalkboard-light focus-within:ring-2 focus-within:ring-chalkboard-bg',
            isOpen ? 'border-chalkboard-light ring-2 ring-chalkboard-bg' : 'border-chalk-dust hover:border-chalkboard-light',
            disabled && 'cursor-not-allowed opacity-60',
            error && !isOpen && 'border-crayon-red',
            className,
          )}
        >
          <button
            type="button"
            disabled={disabled}
            aria-label={isOpen ? 'Fechar calendário' : 'Abrir calendário'}
            aria-expanded={isOpen}
            onClick={() => (isOpen ? setIsOpen(false) : openCalendar())}
            className="flex h-full shrink-0 cursor-pointer items-center rounded-l-lg pl-3.5 text-slate-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard disabled:cursor-not-allowed"
          >
            <HiOutlineCalendarDays className="h-4 w-4" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="DD/MM/AAAA"
            aria-label={label ? `${label} (DD/MM/AAAA)` : 'Data (DD/MM/AAAA)'}
            aria-invalid={Boolean(error)}
            disabled={disabled}
            value={typedText}
            onChange={handleTyping}
            onBlur={handleTypingBlur}
            onClick={openCalendar}
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-slate-dark placeholder:text-slate-muted focus:outline-none disabled:cursor-not-allowed"
          />
        </div>

        {typeof document !== 'undefined' && createPortal(calendar, document.body)}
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
