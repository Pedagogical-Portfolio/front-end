import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HiOutlineCalendarDays, HiOutlineChevronDown } from 'react-icons/hi2'
import { Button, Input } from '@/components/ui'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'

export interface DateRangeValue {
  from: string
  to: string
}

export interface DateRangePickerShortcut {
  label: string
  onSelect: () => void
}

export interface DateRangePickerProps {
  value: DateRangeValue
  onChange: (value: DateRangeValue) => void
  // Atalhos (Este mês, bimestre...) — cabem dentro do popover em vez de
  // botões soltos na barra, que era o que empurrava o filtro pra 3 linhas.
  shortcuts?: DateRangePickerShortcut[]
  className?: string
}

function summarize(value: DateRangeValue): string {
  if (!value.from && !value.to) return 'Todo o período'
  if (value.from && value.to) return `${formatDate(value.from)} – ${formatDate(value.to)}`
  if (value.from) return `A partir de ${formatDate(value.from)}`
  return `Até ${formatDate(value.to)}`
}

// Um único campo compacto (gatilho + popover) no lugar de "De"/"Até" soltos
// mais 4 botões de atalho — é o que fazia a barra de filtro do dashboard
// precisar de 3 linhas em vez de caber numa só.
export function DateRangePicker({ value, onChange, shortcuts = [], className }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false))

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          'flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg border-soft bg-white px-3.5 text-sm text-slate-dark transition-colors',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
          isOpen ? 'border-chalkboard-light ring-2 ring-chalkboard-bg' : 'border-slate-mid hover:border-slate-dark',
        )}
      >
        <HiOutlineCalendarDays className="h-4 w-4 shrink-0 text-slate-soft" />
        <span className="flex-1 truncate text-left">{summarize(value)}</span>
        <HiOutlineChevronDown
          className={cn('h-4 w-4 shrink-0 text-slate-soft transition-transform', isOpen && 'rotate-180')}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="absolute z-30 mt-1.5 w-80 rounded-lg border-soft border-chalk-dust bg-white p-3.5 shadow-soft"
          >
            {shortcuts.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5 border-b border-chalk-dust pb-3">
                {shortcuts.map((shortcut) => (
                  <Button
                    key={shortcut.label}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      shortcut.onSelect()
                      setIsOpen(false)
                    }}
                  >
                    {shortcut.label}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                label="De"
                type="date"
                value={value.from}
                onChange={(event) => onChange({ ...value, from: event.target.value })}
              />
              <Input
                label="Até"
                type="date"
                value={value.to}
                onChange={(event) => onChange({ ...value, to: event.target.value })}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
