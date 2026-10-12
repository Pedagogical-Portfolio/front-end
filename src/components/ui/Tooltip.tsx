import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/utils/cn'

export interface TooltipProps {
  content: ReactNode
  children: ReactNode
  className?: string
  // false quando o conteúdo já é um botão: o foco dele (que sobe até aqui) abre a dica, sem um segundo alvo de Tab.
  focusable?: boolean
}

const GAP = 6

// Dica no visual do sistema (no lugar do `title` do navegador). Vai para o body: dentro de uma
// tabela com rolagem horizontal ela ficaria cortada. Abre no hover, no foco e no toque.
export function Tooltip({ content, children, className, focusable = true }: TooltipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const tooltipId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current?.getBoundingClientRect()
    if (!anchor) return
    setPosition({ top: anchor.top - GAP, left: anchor.left + anchor.width / 2 })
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
  }, [isOpen, updatePosition])

  return (
    <span
      ref={anchorRef}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={isOpen ? tooltipId : undefined}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={() => setIsOpen(false)}
      onClick={focusable ? () => setIsOpen((open) => !open) : undefined}
      className={cn(
        'inline-flex rounded',
        focusable &&
          'cursor-help focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
        className,
      )}
    >
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && position && (
              <motion.span
                role="tooltip"
                id={tooltipId}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.12, ease: 'easeOut' }}
                style={{ top: position.top, left: position.left }}
                className="pointer-events-none fixed z-50 max-w-60 -translate-x-1/2 -translate-y-full rounded-lg border-soft border-chalk-dust bg-white px-3 py-2 text-center text-sm font-medium text-slate-dark shadow-soft"
              >
                {content}
              </motion.span>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </span>
  )
}
