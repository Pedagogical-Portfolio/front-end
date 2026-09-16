import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MultiSelect } from './MultiSelect'

const OPTIONS = [
  { value: 'a', label: 'Ana Lima' },
  { value: 'b', label: 'Bruno Alves' },
  { value: 'c', label: 'Carla Souza' },
]

function Harness() {
  const [value, setValue] = useState<string[]>([])
  return (
    <MultiSelect
      aria-label="Filtrar por aluno"
      placeholder="Todos os alunos (3)"
      options={OPTIONS}
      value={value}
      onChange={setValue}
    />
  )
}

describe('MultiSelect', () => {
  it('mostra o placeholder enquanto nada está selecionado', () => {
    render(<Harness />)
    expect(screen.getByText('Todos os alunos (3)')).toBeInTheDocument()
  })

  it('acumula seleções e resume a quantidade', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Filtrar por aluno' }))
    await user.click(screen.getByRole('option', { name: 'Ana Lima' }))
    expect(screen.getByRole('button', { name: 'Filtrar por aluno' })).toHaveTextContent(
      'Ana Lima',
    )

    await user.click(screen.getByRole('option', { name: 'Bruno Alves' }))
    expect(screen.getByRole('button', { name: 'Filtrar por aluno' })).toHaveTextContent(
      '2 selecionados',
    )
  })

  it('desmarca uma opção já selecionada', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Filtrar por aluno' }))
    await user.click(screen.getByRole('option', { name: 'Ana Lima' }))
    await user.click(screen.getByRole('option', { name: 'Ana Lima' }))

    expect(screen.getByRole('button', { name: 'Filtrar por aluno' })).toHaveTextContent(
      'Todos os alunos (3)',
    )
  })

  it('volta ao estado neutro pelo "Limpar seleção"', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Filtrar por aluno' }))
    await user.click(screen.getByRole('option', { name: 'Carla Souza' }))
    await user.click(screen.getByRole('button', { name: 'Limpar seleção' }))

    expect(screen.getByRole('button', { name: 'Filtrar por aluno' })).toHaveTextContent(
      'Todos os alunos (3)',
    )
  })

  it('separa as opções com uma linha divisória, exceto a primeira', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Filtrar por aluno' }))

    expect(screen.getByRole('option', { name: 'Ana Lima' })).not.toHaveClass('border-t')
    expect(screen.getByRole('option', { name: 'Bruno Alves' })).toHaveClass('border-t')
    expect(screen.getByRole('option', { name: 'Carla Souza' })).toHaveClass('border-t')
  })
})
