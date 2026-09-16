import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

export interface TabItem {
  key: string
  label: string
}

export interface TabsProps {
  tabs: TabItem[]
  activeKey: string
  onChange: (key: string) => void
  className?: string
}

export function Tabs({ tabs, activeKey, onChange, className }: TabsProps) {
  return (
    <div role="tablist" className={cn('flex gap-1 border-b border-chalk-dust', className)}>
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey
        return (
          <motion.button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            whileTap={{ scale: 0.95 }}
            transition={{ duration: 0.12 }}
            className={cn(
              'relative cursor-pointer rounded-t-lg px-4 py-2.5 text-sm font-medium transition-colors',
              'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
              isActive ? 'text-chalkboard' : 'text-slate-soft hover:bg-chalkboard-bg hover:text-chalkboard',
            )}
          >
            {tab.label}
            {isActive && (
              <motion.span
                layoutId="tabs-indicator"
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-chalkboard"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
          </motion.button>
        )
      })}
    </div>
  )
}
