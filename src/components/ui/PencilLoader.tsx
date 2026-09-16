import { motion } from 'motion/react'
import { HiOutlinePencil } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface PencilLoaderProps {
  label?: string
  className?: string
}

// Timings compartilhados: o lápis percorre a linha enquanto ela é "escrita"
// (scaleX 0 -> 1), segura um instante e some, em loop. As duas animações usam
// a mesma curva/tempo para o traço acompanhar a ponta do lápis.
const DURATION = 1.9
const TIMES = [0, 0.55, 0.75, 1]

export function PencilLoader({ label = 'Carregando', className }: PencilLoaderProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn('flex flex-col items-center gap-3', className)}
    >
      <div className="relative h-6 w-36">
        <div className="absolute bottom-1 left-0 h-0.5 w-full overflow-hidden rounded-full bg-chalk-dust">
          <motion.div
            className="h-full w-full origin-left rounded-full bg-chalkboard"
            animate={{ scaleX: [0, 1, 1, 0] }}
            transition={{ duration: DURATION, times: TIMES, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <motion.span
          className="absolute bottom-0 left-0 text-pencil-deep"
          animate={{ x: [0, 124, 124, 0] }}
          transition={{ duration: DURATION, times: TIMES, repeat: Infinity, ease: 'easeInOut' }}
        >
          <HiOutlinePencil className="h-5 w-5 -scale-x-100" />
        </motion.span>
      </div>
      {label && <span className="text-label text-slate-soft">{label}…</span>}
    </div>
  )
}
