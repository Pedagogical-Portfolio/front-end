import { useState } from 'react'
import { cn } from '@/utils/cn'

export type AvatarSize = 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-14 w-14 text-lg',
}

// Tons da família madeira (sem significado de status); só 2, porque wood-warm não fecha 4,5:1.
const TONE_CLASSES = ['bg-wood-bg text-wood', 'bg-wood/12 text-wood']

export interface AvatarProps {
  name: string
  src?: string
  size?: AvatarSize
  className?: string
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  const initials = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : [parts[0]]
  return initials
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function toneFor(name: string): string {
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash + name.charCodeAt(index)) % TONE_CLASSES.length
  }
  return TONE_CLASSES[hash]
}

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const [imageFailed, setImageFailed] = useState(false)

  if (src && !imageFailed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setImageFailed(true)}
        className={cn('shrink-0 rounded-full object-cover', SIZE_CLASSES[size], className)}
      />
    )
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-medium',
        toneFor(name),
        SIZE_CLASSES[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  )
}
