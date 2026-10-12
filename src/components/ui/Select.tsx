import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { HiCheck, HiChevronDown } from 'react-icons/hi2'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { cn } from '@/utils/cn'
import { InfoTooltip } from './InfoTooltip'

export interface SelectOption {
  value: string
  label: string
  icon?: ReactNode
  swatchClassName?: string
}

export type SelectSize = 'sm' | 'md'

const SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'h-9 pl-3 pr-9 text-sm',
  md: 'h-11 pl-3.5 pr-10 text-sm',
}

// `size` nativo omitido: aqui a prop controla a altura do campo.
export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string
  tooltip?: string
  error?: string
  helperText?: string
  options: SelectOption[]
  placeholder?: string
  size?: SelectSize
  bare?: boolean
}

// Setter do protótipo + evento change real: React e react-hook-form enxergam a mudança.
function commitNativeValue(element: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value',
  )?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      tooltip,
      error,
      helperText,
      options,
      placeholder,
      size = 'md',
      bare = false,
      id,
      className,
      disabled,
      ...props
    },
    forwardedRef,
  ) => {
    const generatedId = useId()
    const selectId = id ?? generatedId
    const errorId = `${selectId}-error`
    const listId = `${selectId}-listbox`

    const nativeRef = useRef<HTMLSelectElement | null>(null)
    const listRef = useRef<HTMLUListElement | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(
      isOpen,
      () => setIsOpen(false),
      [listRef],
    )
    const [listPosition, setListPosition] = useState<ListPosition | null>(null)
    const [highlighted, setHighlighted] = useState(0)
    // Espelha o <select> nativo: cobre o uso controlado e o reset() do react-hook-form (que não emite evento).
    const [currentValue, setCurrentValue] = useState('')

    // Sem lista de dependências de propósito: o valor precisa ser relido do
    // DOM a cada render porque o reset() do react-hook-form escreve direto
    // no <select> sem emitir evento nem alterar nenhuma prop. O guard de
    // igualdade garante convergência (no máximo um render extra).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
      const domValue = nativeRef.current?.value ?? ''
      if (domValue !== currentValue) {
        setCurrentValue(domValue)
      }
    })

    const setRefs = useCallback(
      (element: HTMLSelectElement | null) => {
        nativeRef.current = element
        if (typeof forwardedRef === 'function') {
          forwardedRef(element)
        } else if (forwardedRef) {
          forwardedRef.current = element
        }
      },
      [forwardedRef],
    )

    const selected = options.find((option) => option.value === currentValue)

    // A lista vai para o body (portal): dentro de um modal com rolagem ela ficava cortada.
    const updateListPosition = useCallback(() => {
      const anchor = containerRef.current?.getBoundingClientRect()
      if (!anchor) return
      setListPosition(computeListPosition(anchor, window.innerHeight))
    }, [containerRef])

    useLayoutEffect(() => {
      if (!isOpen) return
      updateListPosition()
      window.addEventListener('scroll', updateListPosition, true)
      window.addEventListener('resize', updateListPosition)
      return () => {
        window.removeEventListener('scroll', updateListPosition, true)
        window.removeEventListener('resize', updateListPosition)
      }
    }, [isOpen, updateListPosition])

    const choose = useCallback((value: string) => {
      if (nativeRef.current) {
        commitNativeValue(nativeRef.current, value)
        setCurrentValue(value)
      }
      setIsOpen(false)
    }, [])

    const openList = () => {
      if (disabled) return
      const index = options.findIndex((option) => option.value === currentValue)
      setHighlighted(index >= 0 ? index : 0)
      setIsOpen(true)
    }

    const handleKeyDown = (event: React.KeyboardEvent) => {
      if (disabled) return
      if (!isOpen) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
          event.preventDefault()
          openList()
        }
        return
      }
      if (event.key === 'Escape' || event.key === 'Tab') {
        setIsOpen(false)
        return
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setHighlighted((index) => Math.min(index + 1, options.length - 1))
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setHighlighted((index) => Math.max(index - 1, 0))
      } else if (event.key === 'Home') {
        event.preventDefault()
        setHighlighted(0)
      } else if (event.key === 'End') {
        event.preventDefault()
        setHighlighted(options.length - 1)
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        const option = options[highlighted]
        if (option) choose(option.value)
      }
    }

    const field = (
      <div ref={containerRef} className="relative">
        {/* O <select> nativo é o campo real (ref, react-hook-form, leitores de tela), oculto sob a camada visual. */}
        <select
          ref={setRefs}
          id={selectId}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          // defaultValue só sem `value`, senão o React avisa de controlled/uncontrolled.
          defaultValue={
            props.value === undefined
              ? (props.defaultValue ?? (placeholder ? '' : undefined))
              : undefined
          }
          onKeyDown={handleKeyDown}
          onMouseDown={(event) => {
            // Impede o dropdown do sistema: quem aparece é a lista customizada.
            event.preventDefault()
            if (isOpen) setIsOpen(false)
            else openList()
          }}
          className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div
          aria-hidden="true"
          className={cn(
            'flex w-full items-center justify-between rounded-lg border-soft bg-white text-slate-dark transition-colors',
            'border-chalk-dust hover:border-chalkboard-light',
            // O <select> real está com opacity-0: sem isto, o foco via Tab não aparece.
            'peer-focus-visible:border-chalkboard-light peer-focus-visible:ring-2 peer-focus-visible:ring-chalkboard-bg',
            isOpen && 'border-chalkboard-light ring-2 ring-chalkboard-bg',
            disabled && 'cursor-not-allowed opacity-60',
            error && 'border-crayon-red',
            SIZE_CLASSES[size],
            className,
          )}
        >
          <span className={cn('flex min-w-0 items-center gap-2', !selected && 'text-slate-muted')}>
            {selected?.swatchClassName && (
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', selected.swatchClassName)} />
            )}
            {selected?.icon && <span className="shrink-0">{selected.icon}</span>}
            <span className="truncate">{selected?.label ?? placeholder ?? ''}</span>
          </span>
          <HiChevronDown
            className={cn(
              'absolute h-4 w-4 text-slate-soft transition-transform',
              size === 'sm' ? 'right-3' : 'right-3.5',
              isOpen && 'rotate-180',
            )}
          />
        </div>

        {typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {isOpen && (
                <motion.ul
                  ref={listRef}
                  role="listbox"
                  id={listId}
                  aria-label={label}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  style={
                    listPosition
                      ? {
                          top: listPosition.top,
                          left: listPosition.left,
                          width: listPosition.width,
                          maxHeight: listPosition.maxHeight,
                        }
                      : { visibility: 'hidden' }
                  }
                  className="fixed z-50 overflow-auto rounded-lg border-soft border-chalk-dust bg-white py-1 shadow-soft"
                >
                  {options.map((option, index) => {
                    const isSelected = option.value === currentValue
                    return (
                      <li
                        key={option.value}
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlighted(index)}
                        onMouseDown={(event) => {
                          event.preventDefault()
                          choose(option.value)
                        }}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-sm transition-colors',
                          index > 0 && 'border-t border-chalk-dust',
                          index === highlighted
                            ? 'bg-chalkboard-bg text-chalkboard'
                            : 'text-slate-dark hover:bg-chalkboard-bg hover:text-chalkboard',
                          isSelected && 'font-medium',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {option.swatchClassName && (
                            <span
                              className={cn('h-2.5 w-2.5 shrink-0 rounded-full', option.swatchClassName)}
                            />
                          )}
                          {option.icon && <span className="shrink-0">{option.icon}</span>}
                          <span className="truncate">{option.label}</span>
                        </span>
                        {isSelected && <HiCheck className="h-4 w-4 shrink-0 text-chalkboard" />}
                      </li>
                    )
                  })}
                </motion.ul>
              )}
            </AnimatePresence>,
            document.body,
          )}
      </div>
    )

    if (bare) {
      return field
    }

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <div className="flex items-center gap-1.5">
            <label htmlFor={selectId} className="text-label font-medium text-slate-soft">
              {label}
            </label>
            {tooltip && (
              <InfoTooltip text={tooltip} label={`Mais informações sobre ${label}`} />
            )}
          </div>
        )}
        {field}
        <p
          id={errorId}
          className={cn(
            'min-h-4 text-xs',
            error ? 'text-crayon-red' : 'text-slate-muted',
          )}
        >
          {error ?? helperText ?? ''}
        </p>
      </div>
    )
  },
)

Select.displayName = 'Select'

interface ListPosition {
  top: number
  left: number
  width: number
  maxHeight: number
}

const LIST_GAP = 4
const LIST_MAX_HEIGHT = 240
const VIEWPORT_MARGIN = 8

// Abre para baixo; se embaixo não cabe e em cima há mais espaço, abre para cima.
export function computeListPosition(anchor: DOMRect, viewportHeight: number): ListPosition {
  const spaceBelow = viewportHeight - anchor.bottom - LIST_GAP - VIEWPORT_MARGIN
  const spaceAbove = anchor.top - LIST_GAP - VIEWPORT_MARGIN
  const opensUp = spaceBelow < LIST_MAX_HEIGHT && spaceAbove > spaceBelow
  const maxHeight = Math.max(Math.min(LIST_MAX_HEIGHT, opensUp ? spaceAbove : spaceBelow), 96)
  return {
    top: opensUp ? anchor.top - LIST_GAP - maxHeight : anchor.bottom + LIST_GAP,
    left: anchor.left,
    width: anchor.width,
    maxHeight,
  }
}
