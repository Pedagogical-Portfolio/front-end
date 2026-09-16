import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Input } from './Input'

describe('Input', () => {
  it('associates the label with the field', () => {
    render(<Input label="Nome do aluno" />)
    expect(screen.getByLabelText('Nome do aluno')).toBeInTheDocument()
  })

  it('reserves space for the error message and shows it when present', () => {
    const { rerender } = render(<Input label="Nome" helperText="Ajuda" />)
    const field = screen.getByLabelText('Nome')
    expect(field).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByText('Ajuda')).toBeInTheDocument()

    rerender(<Input label="Nome" error="Campo obrigatório" />)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Campo obrigatório')).toBeInTheDocument()
  })
})
