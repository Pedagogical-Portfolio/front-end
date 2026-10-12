import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { HiCheck, HiChevronDown } from 'react-icons/hi2'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { cn } from '@/utils/cn'
import { InfoTooltip } from './InfoTooltip'
import { computeListPosition, type SelectOption } from './Select'

export interface MultiSelectProps {
  options: SelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  // Nada selecionado equivale a "todos".
  placeholder?: string
  label?: string
  tooltip?: string
  'aria-label'?: string
  disabled?: boolean
  className?: string
}

export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = 'Todos',
  label,
  tooltip,
  'aria-label': ariaLabel,
  disabled = false,
  className,
}: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(
    isOpen,
    () => setIsOpen(false),
    [listRef],
  )
  const [listPosition, setListPosition] = useState<ReturnType<typeof computeListPosition> | null>(
    null,
  )

  // Mesmo motivo do Select: a lista vai para o body para não ficar cortada dentro de um modal.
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

  const toggle = (optionValue: string) => {
    onChange(
      value.includes(optionValue)
        ? value.filter((item) => item !== optionValue)
        : [...value, optionValue],
    )
  }

  const summary =
    value.length === 0
      ? placeholder
      : value.length === 1
        ? (options.find((option) => option.value === value[0])?.label ?? '1 selecionado')
        : `${value.length} selecionados`

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <div className="flex items-center gap-1.5">
          <span className="text-label font-medium text-slate-soft">{label}</span>
          {tooltip && (
            <InfoTooltip text={tooltip} label={`Mais informações sobre ${label}`} />
          )}
        </div>
      )}
      <div ref={containerRef} className="relative">
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel ?? label}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          onClick={() => setIsOpen((open) => !open)}
          className={cn(
            'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-soft bg-white pr-3 pl-3.5 text-sm text-slate-dark transition-colors',
            'border-chalk-dust hover:border-chalkboard-light',
            isOpen && 'border-chalkboard-light ring-2 ring-chalkboard-bg',
            disabled && 'cursor-not-allowed opacity-60',
            className,
          )}
        >
          <span className={cn('truncate', value.length === 0 && 'text-slate-muted')}>
            {summary}
          </span>
          <HiChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-slate-soft transition-transform',
              isOpen && 'rotate-180',
            )}
          />
        </button>

        {typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {isOpen && (
                <motion.div
                  ref={listRef}
                  role="listbox"
                  aria-multiselectable="true"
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
                  {value.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChange([])}
                      className="w-full cursor-pointer border-b border-chalk-dust px-3.5 py-2 text-left text-xs text-chalkboard transition-colors hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard"
                    >
                      Limpar seleção
                    </button>
                  )}
                  {options.map((option, index) => {
                    const isSelected = value.includes(option.value)
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => toggle(option.value)}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-sm text-slate-dark transition-colors hover:bg-chalkboard-bg',
                          'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                          index > 0 && 'border-t border-chalk-dust',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-4 w-4 shrink-0 items-center justify-center rounded border-soft',
                            isSelected
                              ? 'border-chalkboard bg-chalkboard text-white'
                              : 'border-slate-soft/70',
                          )}
                        >
                          {isSelected && <HiCheck className="h-3 w-3" />}
                        </span>
                        <span className="truncate">{option.label}</span>
                      </button>
                    )
                  })}
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )}
      </div>
    </div>
  )
}
