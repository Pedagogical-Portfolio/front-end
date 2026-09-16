import { useState } from 'react'
import { cn } from '@/utils/cn'

export type AvatarSize = 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-14 w-14 text-lg',
}

// Fundo variável por tom, com texto da mesma família. A cor é escolhida
// deterministicamente pelo nome, para a mesma pessoa manter sempre o mesmo
// tom na timeline. Aqui a cor não carrega nenhum significado (é só
// diferenciar pessoas visualmente) — por isso os tons são variações de
// tonalidade de uma única família (madeira), nunca as combinações usadas
// pelos badges de status (`chalkboard-bg`+`chalkboard` = Ativo,
// `pencil-soft`+`pencil-deep` = Pendente): usar essas mesmas cores no
// avatar fazia parecer, de relance, que a cor do círculo dizia algo sobre o
// status da pessoa. Só 2 tons, não 3: `wood-warm` (o terceiro tom antigo)
// fecha ~4,32:1 com texto wood, abaixo do mínimo de 4,5:1 — não há um
// terceiro tom dessa família pálido o bastante pra diferenciar visualmente
// e ainda fechar contraste.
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
        className={cn('rounded-full object-cover', SIZE_CLASSES[size], className)}
      />
    )
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-medium',
        toneFor(name),
        SIZE_CLASSES[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  )
}
