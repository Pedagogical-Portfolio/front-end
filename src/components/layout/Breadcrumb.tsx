import { Link } from 'react-router-dom'
import { HiOutlineArrowLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface BreadcrumbItem {
  label: string
  // Ausente no último item: a página atual não é link.
  to?: string
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[]
  className?: string
}

// A seta leva ao nível imediatamente anterior (penúltimo item), nunca ao topo da trilha.
export function Breadcrumb({ items, className }: BreadcrumbProps) {
  const previousLevel = items.length > 1 ? items[items.length - 2] : undefined

  return (
    <nav
      aria-label="Trilha de navegação"
      className={cn('mb-4 flex flex-wrap items-center gap-2.5 text-sm', className)}
    >
      {previousLevel?.to && (
        <Link
          to={previousLevel.to}
          aria-label="Voltar"
          className="-mx-1 -my-0.5 flex items-center rounded px-1 py-0.5 text-slate-soft transition-colors hover:text-chalkboard-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
        >
          <HiOutlineArrowLeft className="h-4 w-4" />
        </Link>
      )}
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-2.5">
            {index > 0 && <HiOutlineChevronRight className="h-3.5 w-3.5 text-slate-muted" />}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="-mx-1 rounded px-1 py-0.5 text-slate-soft transition-colors hover:text-chalkboard-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={
                  isLast
                    ? 'font-medium text-slate-dark underline decoration-slate-muted underline-offset-4'
                    : 'text-slate-soft'
                }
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
