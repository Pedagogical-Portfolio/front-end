import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

// Cada variante usa texto da mesma família cromática do fundo (regra de coesão
// da seção 2.1 do documento). Nunca preto genérico sobre fundo colorido.
// `neutral` é reservado para "encerrado/inativo/vencido" (algo que já
// terminou, sem ação pendente) — nunca para pendência (usar `highlight`) nem
// para etiqueta puramente informativa sem status (usar `tag`). Confundir
// essas três categorias na mesma cor bege foi o achado central da auditoria
// de cores: a mesma cor deixa de comunicar qualquer coisa específica quando
// carrega significados diferentes.
export type BadgeVariant = 'neutral' | 'success' | 'highlight' | 'danger' | 'info' | 'tag'

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-chalk-dust text-slate-dark',
  success: 'bg-chalkboard-bg text-chalkboard',
  highlight: 'bg-pencil-soft text-pencil-deep',
  danger: 'bg-crayon-red-bg text-crayon-red',
  info: 'bg-crayon-blue-bg text-crayon-blue',
  // Etiqueta informativa sem status (destinatário de comunicado, turma
  // citada como contexto, contador) — família madeira, fora da paleta de
  // status, para não ser lida como "isso terminou" nem "isso precisa de
  // atenção". wood-warm (usado em ícone de Card/EmptyState) não entra aqui:
  // com texto pequeno de badge fecha só ~4,32:1, abaixo do mínimo de 4,5:1;
  // wood-bg é o mesmo par family que fecha ~5,2:1.
  tag: 'bg-wood-bg text-wood',
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  children: ReactNode
}

export function Badge({ variant = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
