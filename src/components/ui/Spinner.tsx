import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

export type SpinnerSize = 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-9 w-9 border-4',
}

export interface SpinnerProps {
  size?: SpinnerSize
  className?: string
}

export function Spinner({ size = 'md', className }: SpinnerProps) {
  return (
    <motion.span
      role="status"
      aria-label="Carregando"
      className={cn(
        'inline-block rounded-full border-current border-t-transparent',
        SIZE_CLASSES[size],
        className,
      )}
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 0.7, ease: 'linear' }}
    />
  )
}
