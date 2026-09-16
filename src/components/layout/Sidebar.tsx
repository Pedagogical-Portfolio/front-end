import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

export interface SidebarItem {
  key: string
  label: string
  icon: ReactNode
}

export interface SidebarProps {
  items: SidebarItem[]
  activeKey: string
  onChange: (key: string) => void
  header?: ReactNode
  footer?: ReactNode
  className?: string
}

// Sidebar da coordenação (desktop): fundo quadro-negro, itens em branco
// translúcido, item ativo com leve véu branco (seção 5.1 do documento).
export function Sidebar({
  items,
  activeKey,
  onChange,
  header,
  footer,
  className,
}: SidebarProps) {
  return (
    <aside
      className={cn(
        'flex h-screen w-56 flex-col bg-chalkboard px-3 py-4',
        className,
      )}
    >
      {header && <div className="mb-6 px-2">{header}</div>}
      <nav className="flex flex-1 flex-col gap-1">
        {items.map((item) => {
          const isActive = item.key === activeKey
          return (
            <motion.button
              key={item.key}
              type="button"
              onClick={() => onChange(item.key)}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.12 }}
              className={cn(
                'relative flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                isActive ? 'text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-indicator"
                  className="absolute inset-0 rounded-lg bg-white/12"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative z-10 text-lg">{item.icon}</span>
              <span className="relative z-10">{item.label}</span>
            </motion.button>
          )
        })}
      </nav>
      {footer && <div className="mt-4 border-t border-white/15 px-2 pt-4">{footer}</div>}
    </aside>
  )
}
