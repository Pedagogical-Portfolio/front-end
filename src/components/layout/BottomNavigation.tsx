import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

export interface BottomNavigationItem {
  key: string
  label: string
  icon: ReactNode
}

export interface BottomNavigationProps {
  items: BottomNavigationItem[]
  activeKey: string
  onChange: (key: string) => void
  className?: string
}

export function BottomNavigation({
  items,
  activeKey,
  onChange,
  className,
}: BottomNavigationProps) {
  return (
    <nav
      className={cn(
        'safe-bottom fixed inset-x-0 bottom-0 z-40 flex border-t border-chalk-dust bg-chalk',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey
        return (
          <motion.button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.12 }}
            className={cn(
              'relative flex flex-1 cursor-pointer flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors',
              'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
              // Itens inativos não tinham NENHUM hover antes (só a animação
              // de toque) — mobile-first não significa "nunca visto num
              // mouse/trackpad" (ex.: emulador, tablet com trackpad).
              isActive ? 'text-chalkboard' : 'text-slate-muted hover:bg-chalkboard-bg hover:text-chalkboard',
            )}
          >
            {isActive && (
              <motion.span
                layoutId="bottom-nav-indicator"
                className="absolute top-0 h-0.5 w-8 rounded-full bg-chalkboard"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className="text-xl">{item.icon}</span>
            {item.label}
          </motion.button>
        )
      })}
    </nav>
  )
}
