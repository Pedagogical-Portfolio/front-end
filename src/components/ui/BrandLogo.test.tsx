import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrandLogo } from './BrandLogo'

describe('BrandLogo', () => {
  it('uses the full green logo on light backgrounds and the light one on green', () => {
    render(
      <>
        <BrandLogo variant="full" />
        <BrandLogo variant="full-on-dark" alt="Logo no verde" />
      </>,
    )

    expect(
      screen.getByAltText('SIPED — Sistema Integrado Pedagógico de Educação e Desenvolvimento'),
    ).toHaveAttribute('src', '/siped-logo.png')
    expect(screen.getByAltText('Logo no verde')).toHaveAttribute('src', '/siped-logo-claro-base.png')
  })

  it('uses the name without the meaning in the sidebar, where the small lettering was unreadable', () => {
    render(<BrandLogo variant="name-on-dark" />)

    expect(screen.getByAltText('SIPED')).toHaveAttribute('src', '/siped-logo-base.png')
  })

  it('uses only the symbol where the name does not fit, rounded so its white corners never show', () => {
    render(<BrandLogo variant="symbol" className="h-8 w-8" />)

    const symbol = screen.getByAltText('SIPED')
    expect(symbol).toHaveAttribute('src', '/siped-logo-solo.png')
    expect(symbol).toHaveClass('rounded-lg', 'h-8', 'w-8')
  })
})
