import { Link } from 'react-router-dom'
import { HiOutlineArrowLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface BreadcrumbItem {
  label: string
  // Ausente no último item: a página atual não é um link para si mesma.
  to?: string
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[]
  className?: string
}

// Trilha "onde eu estou", acima do título — substitui o link solto "←
// Voltar" por algo que também nomeia a seção atual, não só o destino do
// botão de voltar. Setinha no primeiro item preserva a affordance de
// "voltar" que a tela já tinha antes desta trilha existir.
export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav
      aria-label="Trilha de navegação"
      className={cn('mb-4 flex flex-wrap items-center gap-1.5 text-sm', className)}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-1.5">
            {index > 0 && <HiOutlineChevronRight className="h-3.5 w-3.5 text-slate-muted" />}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="flex items-center gap-1.5 rounded text-slate-soft transition-colors hover:text-slate-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                {index === 0 && <HiOutlineArrowLeft className="h-4 w-4" />}
                {item.label}
              </Link>
            ) : (
              <span
                className={isLast ? 'font-medium text-slate-dark' : 'text-slate-soft'}
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}
