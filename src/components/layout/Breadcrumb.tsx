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

// Trilha "onde eu estou", acima do título. A setinha é um controle PRÓPRIO,
// separado dos itens — não faz parte do primeiro item, e nunca leva pro
// topo da trilha. Ela leva pro nível imediatamente anterior (o penúltimo
// item), igual um "← Voltar" de verdade. Bug corrigido aqui: antes a seta
// vivia DENTRO do link do primeiro item, então numa trilha de 3+ níveis
// (ex.: "Minhas turmas > Jardim I > Frequência") clicar nela pulava direto
// pro topo ("Minhas turmas"), nunca pro nível anterior de fato ("Jardim
// I") — só por acaso os dois coincidiam em trilhas de 2 níveis, o que
// escondia o problema até alguém testar uma tela mais funda.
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
              // Cada item leva exatamente para o `to` daquele nível — nunca
              // sempre para o primeiro item. Padding próprio (não só gap
              // entre itens) alarga a área clicável, pra reduzir o risco de
              // clicar no item vizinho sem querer.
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
