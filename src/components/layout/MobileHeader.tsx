import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  HiArrowRightOnRectangle,
  HiOutlineKey,
  HiOutlineUserCircle,
} from 'react-icons/hi2'
import { Avatar, FontSizeControl, BrandLogo } from '@/components/ui'
import { NotificationBell } from './NotificationBell'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'

export interface MobileHeaderProps {
  sectionLabel: string
  userName?: string
  roleLabel?: string
  onProfileClick?: () => void
  onChangePasswordClick?: () => void
  onLogoutClick?: () => void
}

export function MobileHeader({
  sectionLabel,
  userName,
  roleLabel,
  onProfileClick,
  onChangePasswordClick,
  onLogoutClick,
}: MobileHeaderProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false))

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-chalkboard-light/30 bg-chalkboard lg:hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <Link to="/" aria-label="Ir para o início" className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <BrandLogo variant="symbol" alt="" className="h-8 w-8" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-tight text-white/60">SIPED</p>
          <p className="truncate text-sm leading-tight font-medium text-white">{sectionLabel}</p>
        </div>
        <NotificationBell variant="dark" />
        <FontSizeControl variant="dark" />
        {userName && (
          <div ref={containerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsOpen((open) => !open)}
              aria-label="Menu da conta"
              aria-expanded={isOpen}
              className="cursor-pointer rounded-full ring-white/30 transition-shadow hover:ring-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Avatar name={userName} size="sm" />
            </button>

            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  className="absolute top-full right-0 z-40 mt-2 w-48 overflow-hidden rounded-lg border-soft border-chalk-dust bg-white py-1 shadow-soft"
                >
                  <div className="border-b border-chalk-dust px-3 pt-1 pb-2">
                    <p className="truncate text-sm font-medium text-slate-dark">{userName}</p>
                    {roleLabel && <p className="text-xs text-slate-mid">{roleLabel}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      onProfileClick?.()
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-dark transition-colors hover:bg-chalkboard-bg"
                  >
                    <HiOutlineUserCircle className="h-4 w-4 shrink-0 text-slate-mid" />
                    Meu perfil
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      onChangePasswordClick?.()
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-dark transition-colors hover:bg-chalkboard-bg"
                  >
                    <HiOutlineKey className="h-4 w-4 shrink-0 text-slate-mid" />
                    Alterar senha
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      onLogoutClick?.()
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-dark transition-colors hover:bg-chalkboard-bg"
                  >
                    <HiArrowRightOnRectangle className="h-4 w-4 shrink-0 text-slate-mid" />
                    Sair
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </header>
  )
}
