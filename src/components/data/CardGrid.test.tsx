import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CardGrid } from './CardGrid'

describe('CardGrid', () => {
  it('mantém uma coluna no mobile', () => {
    const { container } = render(
      <CardGrid>
        <div>a</div>
      </CardGrid>,
    )
    expect(container.firstChild).toHaveClass('grid-cols-1')
  })

  it('para em duas colunas para cards de texto corrido', () => {
    const { container } = render(
      <CardGrid>
        <div>a</div>
      </CardGrid>,
    )
    expect(container.firstChild).toHaveClass('md:grid-cols-2')
    expect(container.firstChild).not.toHaveClass('xl:grid-cols-3')
  })

  it('chega a três colunas para cards de uma linha', () => {
    const { container } = render(
      <CardGrid columns={3}>
        <div>a</div>
      </CardGrid>,
    )
    expect(container.firstChild).toHaveClass('md:grid-cols-2', 'xl:grid-cols-3')
  })
})
