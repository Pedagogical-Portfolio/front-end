import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from './Button'

describe('Button', () => {
  it('renders children and responds to click', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Salvar</Button>)

    const button = screen.getByRole('button', { name: 'Salvar' })
    await userEvent.click(button)

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('shows a spinner and blocks clicks while isLoading', async () => {
    const onClick = vi.fn()
    render(
      <Button onClick={onClick} isLoading>
        Salvar
      </Button>,
    )

    const button = screen.getByRole('button', { name: /Salvar/ })
    expect(button).toBeDisabled()
    expect(screen.getByRole('status', { name: 'Carregando' })).toBeInTheDocument()

    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('applies the variant classes', () => {
    render(<Button variant="danger">Excluir</Button>)
    expect(screen.getByRole('button', { name: 'Excluir' })).toHaveClass('bg-crayon-red')
  })
})
