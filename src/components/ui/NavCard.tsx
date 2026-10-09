import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

export interface NavCardProps {
  to: string
  icon: ReactNode
  title: string
  description?: string
  badge?: ReactNode
  disabled?: boolean
  disabledHint?: string
}

export function NavCard({
  to,
  icon,
  title,
  description,
  badge,
  disabled = false,
  disabledHint,
}: NavCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-chalkboard-bg text-2xl text-chalkboard">
          {icon}
        </span>
        {badge}
      </div>
      <div>
        <p className="text-base font-medium text-slate-dark">{title}</p>
        {description && <p className="text-label text-slate-mid">{description}</p>}
        {disabled && disabledHint && (
          <p className="text-label mt-0.5 text-slate-muted">{disabledHint}</p>
        )}
      </div>
    </>
  )

  const className = cn(
    // h-full: iguala a altura dos cards da mesma linha da grade.
    'flex h-full flex-col justify-between gap-3 rounded-xl border-soft border-chalk-dust bg-white p-4 text-left transition-colors',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
    disabled
      ? 'cursor-not-allowed opacity-60'
      : 'cursor-pointer hover:border-chalkboard-light hover:bg-chalkboard-bg',
  )

  const motionProps = {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.25, ease: 'easeOut' as const },
    className: 'h-full',
  }

  if (disabled) {
    return (
      <motion.div {...motionProps} className={cn(motionProps.className, className)} aria-disabled="true">
        {content}
      </motion.div>
    )
  }

  return (
    <motion.div {...motionProps} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
      <Link to={to} className={className}>
        {content}
      </Link>
    </motion.div>
  )
}
