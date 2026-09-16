import { AnimatePresence, motion } from 'motion/react'
import { HiOutlineWifi } from 'react-icons/hi2'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

// Faixa discreta no topo quando o dispositivo está sem conexão. O trabalho
// offline (ver dados em cache, criar registros na fila) continua — a faixa
// só informa o estado.
export function OfflineBanner() {
  const isOnline = useOnlineStatus()

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          role="status"
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="safe-top sticky top-0 z-50 flex items-center justify-center gap-2 bg-pencil-deep px-4 py-1.5 text-center text-xs font-medium text-white"
        >
          <HiOutlineWifi className="h-4 w-4" />
          Você está offline — suas ações serão sincronizadas ao reconectar.
        </motion.div>
      )}
    </AnimatePresence>
  )
}
