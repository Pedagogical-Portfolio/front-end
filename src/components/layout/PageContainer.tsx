import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { BackToTopButton } from './BackToTopButton'

// Três larguras, escolhidas pelo tipo de conteúdo — não pelo perfil de
// usuário. Antes cada tela declarava seu próprio `max-w-*`, e os valores
// derivaram (2xl, 3xl, 5xl, 6xl) porque as telas mobile-first nunca foram
// revisadas para desktop.
//
// - `narrow`: leitura em coluna única e formulários. Linha longa demais
//   prejudica a leitura, então aqui a limitação é proposital.
// - `document`: página que espelha uma folha A4 na tela (portfólio
//   imprimível). Alargar afastaria a prévia do resultado impresso.
// - `content`: listas de cards. A largura extra vira mais colunas (CardGrid),
//   não cards mais gordos.
// - `wide`: consoles com tabela e filtros. É a largura da tela de
//   Responsáveis, tomada como referência de aproveitamento no desktop.
// - `full`: painel de métricas (dashboard), sem teto de largura — usa toda
//   a área disponível ao lado da barra lateral, como um relatório de BI.
export type PageWidth = 'narrow' | 'document' | 'content' | 'wide' | 'full'

const WIDTH_CLASSES: Record<PageWidth, string> = {
  narrow: 'max-w-2xl',
  document: 'max-w-3xl',
  content: 'max-w-5xl',
  wide: 'max-w-6xl',
  full: 'max-w-full',
}

export interface PageContainerProps extends HTMLAttributes<HTMLElement> {
  width?: PageWidth
  children: ReactNode
}

// Container único de todas as telas autenticadas. Centraliza a largura e o
// respiro horizontal para que a troca de tela não desloque o conteúdo.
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
      {/* Padrão único pra qualquer tela longa — não exige que cada página
          lembre de somar o próprio atalho. */}
      <BackToTopButton />
    </main>
  )
}
