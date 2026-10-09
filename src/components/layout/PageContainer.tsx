import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { BackToTopButton } from './BackToTopButton'

// `content`, `wide` e `full` têm hoje a mesma classe; os nomes marcam só a intenção (hub, tabela, dashboard).
export type PageWidth = 'narrow' | 'document' | 'content' | 'wide' | 'full'

const WIDTH_CLASSES: Record<PageWidth, string> = {
  narrow: 'max-w-2xl',
  document: 'max-w-3xl',
  content: 'max-w-full',
  wide: 'max-w-full',
  full: 'max-w-full',
}

export interface PageContainerProps extends HTMLAttributes<HTMLElement> {
  width?: PageWidth
  children: ReactNode
}

export function PageContainer({
  width = 'content',
  className,
  children,
  ...props
}: PageContainerProps) {
  return (
    <main
      className={cn(
        'mx-auto w-full px-4 py-6 lg:px-8 lg:py-8',
        WIDTH_CLASSES[width],
        className,
      )}
      {...props}
    >
      {children}
      <BackToTopButton />
    </main>
  )
}
