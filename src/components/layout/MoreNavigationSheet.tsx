import type { RefObject } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/utils/cn'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import type { NavEntry } from './navigation'

export interface MoreNavigationSheetProps {
  isOpen: boolean
  entries: NavEntry[]
  activeKey: string
  onSelect: (key: string) => void
  onClose: () => void
  // O botão "Mais" fica fora do painel: sem isto, tocar nele para fechar reabriria o painel.
  toggleRef: RefObject<HTMLElement | null>
}

export function MoreNavigationSheet({
  isOpen,
  entries,
  activeKey,
  onSelect,
  onClose,
  toggleRef,
}: MoreNavigationSheetProps) {
  const panelRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, onClose, [toggleRef])

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-label="Mais opções do menu"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="bottom-nav-offset fixed inset-x-0 z-40 border-t-2 border-chalk-dust bg-white px-4 py-3 lg:hidden"
        >
          <ul className="grid grid-cols-3 gap-2">
            {entries.map((entry) => {
              const isActive = entry.key === activeKey
              return (
                <li key={entry.key}>
                  <button
                    type="button"
                    onClick={() => onSelect(entry.key)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex w-full cursor-pointer flex-col items-center gap-1 rounded-lg border-soft px-2 py-3 text-xs font-medium transition-colors',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
                      isActive
                        ? 'border-chalkboard-light bg-chalkboard-bg text-chalkboard'
                        : 'border-chalk-dust bg-chalk text-slate-mid hover:border-chalkboard-light hover:text-chalkboard',
                    )}
                  >
                    <span className="text-xl">{entry.icon}</span>
                    <span className="text-center">{entry.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
