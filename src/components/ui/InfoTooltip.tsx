import { useId, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HiOutlineInformationCircle } from 'react-icons/hi2'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { cn } from '@/utils/cn'

export interface InfoTooltipProps {
  text: string
  label?: string
  className?: string
}

// Ícone de informação com dica ao passar o mouse (desktop), focar (teclado)
// ou tocar (celular, sem hover — por isso o clique também alterna, e não só
// mostra). Fecha ao tocar fora ou Esc, mesmo padrão do Select customizado.
export function InfoTooltip({ text, label = 'Mais informações', className }: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useDismissOnOutsideOrEscape<HTMLSpanElement>(isOpen, () => setIsOpen(false))
  const tooltipId = useId()

  return (
    <span ref={containerRef} className={cn('relative inline-flex', className)}>
      <motion.button
        type="button"
        aria-label={label}
        aria-describedby={isOpen ? tooltipId : undefined}
        onMouseEnter={() => setIsOpen(true)}
        onMouseLeave={() => setIsOpen(false)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onClick={(event) => {
          event.stopPropagation()
          setIsOpen((open) => !open)
        }}
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.95 }}
        transition={{ duration: 0.12 }}
        className="flex cursor-help items-center text-slate-muted transition-colors hover:text-chalkboard focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard focus-visible:outline-current focus-visible:rounded-full"
      >
        <HiOutlineInformationCircle className="h-4 w-4" />
      </motion.button>
      <AnimatePresence>
        {isOpen && (
          <motion.span
            role="tooltip"
            id={tooltipId}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="absolute top-full left-1/2 z-30 mt-1.5 w-56 -translate-x-1/2 rounded-lg border-soft border-chalk-dust bg-white px-3 py-2 text-xs leading-relaxed text-slate-mid shadow-soft"
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
