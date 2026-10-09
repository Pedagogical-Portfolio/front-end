import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { HiOutlineArrowPath } from 'react-icons/hi2'
import { useAppUpdate } from '@/hooks/useAppUpdate'

// Aplica a versão nova na próxima troca de página (nunca no meio de um formulário); o botão permite atualizar na hora.
export function UpdateBanner() {
  const { updateAvailable, applyUpdate } = useAppUpdate()
  const { pathname } = useLocation()
  const pathnameWhenDetected = useRef<string | null>(null)

  useEffect(() => {
    if (!updateAvailable) return
    if (pathnameWhenDetected.current === null) {
      pathnameWhenDetected.current = pathname
      return
    }
    if (pathname !== pathnameWhenDetected.current) applyUpdate()
  }, [updateAvailable, pathname, applyUpdate])

  return (
    <AnimatePresence>
      {updateAvailable && (
        <motion.div
          role="status"
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="safe-top sticky top-0 z-50 flex items-center justify-center gap-3 bg-chalkboard px-4 py-1.5 text-center text-xs font-medium text-white"
        >
          <span className="flex items-center gap-2">
            <HiOutlineArrowPath className="h-4 w-4" />
            Nova versão disponível.
          </span>
          <button
            type="button"
            onClick={applyUpdate}
            className="cursor-pointer rounded-lg border-soft border-white px-2.5 py-0.5 text-xs font-medium text-white transition-colors hover:bg-white hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Atualizar
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
