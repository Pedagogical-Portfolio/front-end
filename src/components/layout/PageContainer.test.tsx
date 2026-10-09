import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PageContainer } from './PageContainer'

describe('PageContainer', () => {
  // Sem teto de largura por padrão (hubs de card, ex.: Início) — o
  // CardGrid tem seu próprio teto de colunas por breakpoint, então isso
  // nunca vira "cards esticados ao infinito", só some com a sobra de
  // espaço em branco.
  it('não limita a largura de hubs de card por padrão', () => {
    render(<PageContainer>conteúdo</PageContainer>)
    expect(screen.getByRole('main')).toHaveClass('max-w-full')
  })

  // "wide" preenche toda a largura disponível (mesma classe de "full") —
  // um teto fixo deixava sobra de espaço em branco em monitores largos.
  it('aplica largura cheia (sem teto) para consoles de tabela', () => {
    render(<PageContainer width="wide">conteúdo</PageContainer>)
    expect(screen.getByRole('main')).toHaveClass('max-w-full')
  })

  it('mantém o respiro horizontal igual em todas as larguras', () => {
    const { rerender } = render(<PageContainer width="narrow">conteúdo</PageContainer>)
    expect(screen.getByRole('main')).toHaveClass('px-4', 'lg:px-8')

    rerender(<PageContainer width="wide">conteúdo</PageContainer>)
    expect(screen.getByRole('main')).toHaveClass('px-4', 'lg:px-8')
  })

  it('aceita classes extras sem perder as próprias', () => {
    render(<PageContainer className="pb-28">conteúdo</PageContainer>)
    const main = screen.getByRole('main')
    expect(main).toHaveClass('pb-28')
    expect(main).toHaveClass('mx-auto')
  })
})
