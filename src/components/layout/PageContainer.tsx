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
// - `content`: hubs de card (Início, Minhas turmas, espaço de trabalho da
//   turma...). Sem teto de largura — mesma classe de `wide`/`full` hoje: a
//   largura extra ainda vira mais colunas no CardGrid (que tem seu próprio
//   teto de 2/3 colunas por breakpoint, então nunca estica ao infinito),
//   mas um `max-w-5xl` fixo aqui deixava essas telas com sobra grande de
//   espaço em branco quando o CardGrid já atingiu o teto de colunas —
//   exatamente o "bloco central encolhido" apontado no Início do Professor.
// - `wide`: consoles com tabela e filtros (Alunos, Responsáveis, Turmas,
//   Frequência, Conteúdo diário, Avaliação BNCC...). Sem teto de largura —
//   preenche toda a área disponível ao lado da barra lateral, igual
//   `full`; um `max-w-6xl` fixo aqui deixava sobra grande de espaço em
//   branco em monitores largos, reduzindo o tamanho efetivo de
//   texto/tabela/botões.
// - `full`: painel de métricas (dashboard), sem teto de largura — usa toda
//   a área disponível ao lado da barra lateral, como um relatório de BI.
//
// `content`, `wide` e `full` têm hoje a MESMA classe (`max-w-full`) —
// mantidos como três nomes separados só pela intenção semântica no código
// de cada tela (hub de cards vs. console de tabela vs. painel de
// métricas), não porque ainda produzam larguras diferentes.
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
