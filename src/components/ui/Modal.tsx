import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { HiXMark } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  // Identifica o tipo de entidade sendo criada/editada, batendo o olho —
  // mesmo padrão visual (badge tonal) de CardTitle, tom único (chalkboard)
  // em vez de um tom por modal: reforça "que tipo de coisa é isso", não
  // codifica um segundo vocabulário de cor por cima do já estabelecido.
  icon?: ReactNode
  // 'red' só para o modal de feedback de erro (FeedbackModal) — todo o
  // resto do sistema usa o padrão 'chalkboard', que também é o default
  // (não quebra nenhum uso existente do `icon`).
  tone?: 'chalkboard' | 'red'
  children: ReactNode
  // Ações fixas no rodapé: ficam sempre visíveis, fora da área que rola.
  footer?: ReactNode
  className?: string
}

export function Modal({
  isOpen,
  onClose,
  title,
  icon,
  tone = 'chalkboard',
  children,
  footer,
  className,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    // Trava a rolagem da página atrás do modal: sem isso, o gesto de rolar
    // no celular move o fundo em vez do conteúdo do modal.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen, onClose])

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        // No celular o painel encosta embaixo (bottom sheet), alcançável com
        // o polegar; a partir de sm volta a ser um diálogo centralizado.
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-slate-dark/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={cn(
              'relative z-10 flex max-h-modal w-full max-w-lg flex-col rounded-t-xl border-soft border-chalk-dust bg-white shadow-soft sm:rounded-xl',
              className,
            )}
          >
            <div className="flex shrink-0 items-start justify-between gap-3 px-6 pt-6 pb-4">
              {title && (
                <h2 className="flex items-center gap-2.5 text-base font-medium text-slate-dark">
                  {icon && (
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg',
                        tone === 'red' ? 'bg-crayon-red-bg text-crayon-red' : 'bg-chalkboard-bg text-chalkboard',
                      )}
                    >
                      {icon}
                    </span>
                  )}
                  {title}
                </h2>
              )}
              <motion.button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.15 }}
                className="-mt-1 cursor-pointer rounded-md p-1 text-slate-soft transition-colors hover:bg-chalk-dust hover:text-slate-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                <HiXMark className="h-5 w-5" />
              </motion.button>
            </div>

            {/* Área rolável: garante que conteúdo longo (ex.: lista da BNCC)
                nunca fique inacessível. pb-2 é folga proposital, não
                estética — sem ela, um botão (ou qualquer elemento com
                whileHover/whileTap de escala) colado na borda inferior
                cresce ~1px além do limite ao passar o mouse (transform de
                escala conta pra "scrollable overflow" do navegador mesmo
                sem mudar layout nenhum), e isso sozinho já basta pra fazer
                o scroll aparecer numa tela que cabia perfeitamente sem
                interação nenhuma. Confirmado medindo scrollHeight ×
                clientHeight antes/durante hover. */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-2">{children}</div>

            {footer ? (
              <div className="pb-safe shrink-0 border-t border-chalk-dust px-6 pt-4">
                {footer}
              </div>
            ) : (
              <div className="pb-safe shrink-0" />
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
