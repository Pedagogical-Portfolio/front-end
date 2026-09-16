import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HiAcademicCap, HiArrowRightOnRectangle, HiOutlineKey } from 'react-icons/hi2'
import { Avatar, FontSizeControl } from '@/components/ui'
import { NotificationBell } from './NotificationBell'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'

export interface MobileHeaderProps {
  // Nome da área atual (o mesmo rótulo do item de navegação).
  sectionLabel: string
  userName?: string
  onChangePasswordClick?: () => void
  onLogoutClick?: () => void
}

// Cabeçalho fixo das telas no mobile: marca à esquerda, seção atual e o
// avatar. O avatar abre um menu de 2 ações (Alterar senha / Sair) — antes
// disparava o logout direto; agora que há uma segunda ação, vira um
// popover pequeno ancorado no próprio botão (mesmo mecanismo de
// dismiss-on-outside-click do resto do sistema), sem a complexidade de
// reposicionamento do sino de notificações — o avatar sempre fica no
// mesmo canto do header, não precisa lidar com aparecer em dois lugares
// diferentes da tela.
export function MobileHeader({
  sectionLabel,
  userName,
  onChangePasswordClick,
  onLogoutClick,
}: MobileHeaderProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false))

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-chalkboard-light/30 bg-chalkboard lg:hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pencil text-slate-dark">
          <HiAcademicCap className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-tight text-white/60">Portfólio Pedagógico</p>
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
