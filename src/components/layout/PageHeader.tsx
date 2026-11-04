import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export interface PageHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  // Elemento à esquerda do título, como a foto de um aluno ou de uma conta.
  leading?: ReactNode
  // Botões da página: sempre à direita do título no computador, abaixo dele no celular.
  actions?: ReactNode
  // Página do menu: o título já aparece no cabeçalho do celular, então some lá (o subtítulo fica).
  isMenuPage?: boolean
  // Título de seção dentro da página (h2), em vez do título da página (h1).
  isSection?: boolean
  className?: string
}

// Cabeçalho único de toda página: mesmo espaçamento, mesmo tamanho de título e mesmo lugar para os botões.
export function PageHeader({
  title,
  subtitle,
  leading,
  actions,
  isMenuPage = false,
  isSection = false,
  className,
}: PageHeaderProps) {
  const Heading = isSection ? 'h2' : 'h1'
  return (
    <header
      className={cn(
        'mb-6 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <div className="min-w-0">
          <Heading
            className={cn(
              'font-medium text-slate-dark',
              isSection ? 'text-base' : 'text-title',
              isMenuPage && 'sr-only lg:not-sr-only',
            )}
          >
            {title}
          </Heading>
          {subtitle && <p className="text-sm text-slate-mid">{subtitle}</p>}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">{actions}</div>
      )}
    </header>
  )
}
