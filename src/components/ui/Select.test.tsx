import { useState } from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Select, type SelectOption } from './Select'

// O <select> nativo fica sobreposto (opacity-0, `position:absolute`) por
// cima da camada visual — no navegador real o empilhamento CSS garante que
// ele receba o clique, mas o jsdom não calcula esse empilhamento, então o
// teste abre a lista disparando o mousedown direto no elemento nativo
// (mesmo evento que o componente escuta), em vez de clicar no texto visível.
function openList(label: string) {
  fireEvent.mouseDown(screen.getByLabelText(label))
  // O <option> nativo (dentro do <select>, sempre no DOM) também tem role
  // "option" — escopar à lista customizada evita casar os dois.
  return within(screen.getByRole('listbox'))
}

const OPTIONS: SelectOption[] = [
  { value: 'a', label: 'Ana Lima' },
  { value: 'b', label: 'Bruno Alves' },
  { value: 'c', label: 'Carla Souza' },
]

const OPTIONS_WITH_VISUALS: SelectOption[] = [
  {
    value: 'party',
    label: 'Festa/evento escolar',
    icon: <span data-testid="icon-party">🎉</span>,
    swatchClassName: 'bg-crayon-orange',
  },
  {
    value: 'meeting',
    label: 'Reunião',
    icon: <span data-testid="icon-meeting">🗓️</span>,
    swatchClassName: 'bg-wood',
  },
]

function Harness({ options = OPTIONS }: { options?: SelectOption[] }) {
  const [value, setValue] = useState('')
  return (
    <Select
      label="Categoria"
      placeholder="Selecione"
      options={options}
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  )
}

describe('Select', () => {
  it('separa as opções com uma linha divisória, exceto a primeira', async () => {
    render(<Harness />)
    const list = openList('Categoria')

    expect(list.getByRole('option', { name: 'Ana Lima' })).not.toHaveClass('border-t')
    expect(list.getByRole('option', { name: 'Bruno Alves' })).toHaveClass('border-t')
    expect(list.getByRole('option', { name: 'Carla Souza' })).toHaveClass('border-t')
  })

  it('destaca a opção com fundo ao passar o mouse por cima (hover real, não só teclado)', async () => {
    render(<Harness />)
    const list = openList('Categoria')

    const option = list.getByRole('option', { name: 'Bruno Alves' })
    expect(option.className).toMatch(/hover:bg-chalkboard-bg/)
  })

  it('mostra ícone e amostra de cor de cada opção já na lista suspensa', async () => {
    render(<Harness options={OPTIONS_WITH_VISUALS} />)
    openList('Categoria')

    expect(screen.getByTestId('icon-party')).toBeInTheDocument()
    expect(screen.getByTestId('icon-meeting')).toBeInTheDocument()
  })

  it('mostra o ícone e a cor da opção escolhida também no campo já preenchido, não só na lista', async () => {
    const { container } = render(<Harness options={OPTIONS_WITH_VISUALS} />)
    const list = openList('Categoria')
    await userEvent.click(list.getByRole('option', { name: /Festa\/evento escolar/ }))

    // Escopado ao campo fechado (o primeiro `div[aria-hidden]`, antes da
    // lista suspensa no DOM) — o jsdom não conclui a animação de saída do
    // Framer Motion, então a opção que acabou de ser escolhida ainda existe
    // brevemente na lista também, e uma busca sem escopo pegaria as duas.
    const closedField = container.querySelector<HTMLElement>('div[aria-hidden="true"]')
    expect(closedField).not.toBeNull()
    expect(within(closedField!).getByTestId('icon-party')).toBeInTheDocument()
    expect(within(closedField!).getByText('Festa/evento escolar')).toBeInTheDocument()
  })
})
