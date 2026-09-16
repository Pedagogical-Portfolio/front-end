import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useDismissOnOutsideOrEscape } from './useDismissOnOutsideOrEscape'

function TestPopover({ isOpen, onDismiss }: { isOpen: boolean; onDismiss: () => void }) {
  const ref = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, onDismiss)
  return (
    <div>
      <div ref={ref}>{isOpen && <button type="button">Dentro</button>}</div>
      <button type="button">Fora</button>
    </div>
  )
}

describe('useDismissOnOutsideOrEscape', () => {
  it('calls onDismiss when clicking outside the container', async () => {
    const onDismiss = vi.fn()
    render(<TestPopover isOpen onDismiss={onDismiss} />)

    await userEvent.click(screen.getByRole('button', { name: 'Fora' }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('does not call onDismiss when clicking inside the container', async () => {
    const onDismiss = vi.fn()
    render(<TestPopover isOpen onDismiss={onDismiss} />)

    await userEvent.click(screen.getByRole('button', { name: 'Dentro' }))

    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('calls onDismiss when pressing Escape', async () => {
    const onDismiss = vi.fn()
    render(<TestPopover isOpen onDismiss={onDismiss} />)

    await userEvent.keyboard('{Escape}')

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('does nothing while closed', async () => {
    const onDismiss = vi.fn()
    render(<TestPopover isOpen={false} onDismiss={onDismiss} />)

    await userEvent.click(screen.getByRole('button', { name: 'Fora' }))
    await userEvent.keyboard('{Escape}')

    expect(onDismiss).not.toHaveBeenCalled()
  })

  // Prova que o callback não fica preso a um closure velho quando o
  // componente pai re-renderiza com uma nova função inline (o caso comum de
  // `onDismiss={() => setIsOpen(false)}`) enquanto o popover segue aberto.
  it('always calls the latest onDismiss, even if it changes identity while still open', async () => {
    const firstDismiss = vi.fn()
    const secondDismiss = vi.fn()
    const { rerender } = render(<TestPopover isOpen onDismiss={firstDismiss} />)
    rerender(<TestPopover isOpen onDismiss={secondDismiss} />)

    await userEvent.click(screen.getByRole('button', { name: 'Fora' }))

    expect(firstDismiss).not.toHaveBeenCalled()
    expect(secondDismiss).toHaveBeenCalledTimes(1)
  })
})
