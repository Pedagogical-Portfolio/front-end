import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BackToTopButton } from './BackToTopButton'

function setScrollY(value: number) {
  Object.defineProperty(window, 'scrollY', { value, writable: true, configurable: true })
}

describe('BackToTopButton', () => {
  beforeEach(() => setScrollY(0))
  afterEach(() => setScrollY(0))

  it('stays hidden on a short page (before scrolling)', () => {
    render(<BackToTopButton />)
    expect(screen.queryByRole('button', { name: 'Voltar ao topo' })).not.toBeInTheDocument()
  })

  it('appears once the page scrolls past the threshold, and scrolls back to top on click', () => {
    render(<BackToTopButton />)

    setScrollY(600)
    fireEvent.scroll(window)
    const button = screen.getByRole('button', { name: 'Voltar ao topo' })
    expect(button).toBeInTheDocument()

    let scrollToArgs: unknown
    window.scrollTo = ((args: unknown) => {
      scrollToArgs = args
    }) as typeof window.scrollTo

    fireEvent.click(button)
    expect(scrollToArgs).toEqual({ top: 0, behavior: 'smooth' })
  })

  it('hides again once scrolled back near the top', () => {
    render(<BackToTopButton />)

    setScrollY(600)
    fireEvent.scroll(window)
    expect(screen.getByRole('button', { name: 'Voltar ao topo' })).toBeInTheDocument()

    setScrollY(0)
    fireEvent.scroll(window)
    expect(screen.queryByRole('button', { name: 'Voltar ao topo' })).not.toBeInTheDocument()
  })
})
