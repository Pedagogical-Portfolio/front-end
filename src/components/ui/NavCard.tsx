import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'

export interface NavCardProps {
  to: string
  icon: ReactNode
  title: string
  description?: string
  // Selo no canto (contagem de pendentes, % de entrega) — um ReactNode
  // pronto (normalmente um <Badge>) em vez de props soltas, para não
  // acoplar este componente genérico a uma única forma de selo.
  badge?: ReactNode
  // Card sem tela por trás ainda (ex.: dashboard da Fatia 5/6) — mostra o
  // convite, mas não navega, para não parecer um link quebrado.
  disabled?: boolean
  disabledHint?: string
}

// Card grande de navegação da Home (seção 1.1 do plano de acessibilidade):
// é a porta de entrada de cada perfil para sua ação principal, pensado para
// quem tem pouca familiaridade com o sistema — ícone grande, título e
// descrição claros, área de toque generosa (bem acima do mínimo de 48px do
// WCAG só pela própria largura do card).
export function NavCard({
  to,
  icon,
  title,
  description,
  badge,
  disabled = false,
  disabledHint,
}: NavCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-chalkboard-bg text-2xl text-chalkboard">
          {icon}
        </span>
        {badge}
      </div>
      <div>
        <p className="text-base font-medium text-slate-dark">{title}</p>
        {description && <p className="text-label text-slate-mid">{description}</p>}
        {disabled && disabledHint && (
          <p className="text-label mt-0.5 text-slate-muted">{disabledHint}</p>
        )}
      </div>
    </>
  )

  const className = cn(
    // Fundo branco, não chalk: sobre a página (que já é chalk), um card
    // chalk-sobre-chalk só se distingue pela borda — quase invisível.
    // h-full preenche a célula da grade (que o CSS Grid já estica pra
    // igualar a linha inteira) — sem isso, um card com descrição de 1
    // linha renderiza mais baixo que o vizinho com 2 linhas, porque só o
    // <Link> tem conteúdo visível, não o item da grade em volta dele.
    'flex h-full flex-col justify-between gap-3 rounded-xl border-soft border-chalk-dust bg-white p-4 text-left transition-colors',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
    disabled
      ? 'cursor-not-allowed opacity-60'
      // Fundo cheio (não a 40% de opacidade) no hover: a versão anterior foi
      // apontada como "quase imperceptível" numa auditoria de usabilidade —
      // border-width já é a única alavanca de destaque permitida (CLAUDE.md
      // proíbe sombra em card), então o fundo precisa carregar mais peso.
      : 'cursor-pointer hover:border-chalkboard-light hover:bg-chalkboard-bg',
  )

  const motionProps = {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.25, ease: 'easeOut' as const },
    className: 'h-full',
  }

  if (disabled) {
    return (
      <motion.div {...motionProps} className={cn(motionProps.className, className)} aria-disabled="true">
        {content}
      </motion.div>
    )
  }

  return (
    <motion.div {...motionProps} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
      <Link to={to} className={className}>
        {content}
      </Link>
    </motion.div>
  )
}
