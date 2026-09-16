import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { NavCard } from './NavCard'

function renderCard(props: Partial<React.ComponentProps<typeof NavCard>> = {}) {
  return render(
    <MemoryRouter>
      <NavCard to="/destino" icon={<span>ícone</span>} title="Card de teste" {...props} />
    </MemoryRouter>,
  )
}

describe('NavCard', () => {
  it('renders as a link to the given route when enabled', () => {
    renderCard()
    const link = screen.getByRole('link', { name: /Card de teste/ })
    expect(link).toHaveAttribute('href', '/destino')
  })

  it('shows the description and badge', () => {
    renderCard({ description: 'Descrição do card', badge: <span>3</span> })
    expect(screen.getByText('Descrição do card')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('does not render a link when disabled, showing the hint instead', () => {
    renderCard({ disabled: true, disabledHint: 'Em breve' })
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText('Em breve')).toBeInTheDocument()
  })
})
