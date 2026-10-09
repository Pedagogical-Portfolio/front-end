import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Breadcrumb } from './Breadcrumb'

describe('Breadcrumb', () => {
  it('shows the current item darker/bold and underlined, distinct from the clickable link', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[{ label: 'Alunos', to: '/students' }, { label: 'Sofia Andrade' }]}
        />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: /Alunos/ })
    const current = screen.getByText('Sofia Andrade')

    expect(current).toHaveAttribute('aria-current', 'page')
    expect(current.className).toMatch(/font-medium/)
    expect(current.className).toMatch(/text-slate-dark/)
    // Página atual ganha sublinhado permanente (destaque extra, item 3 do
    // pedido) — diferente do link, que só sublinha no hover.
    expect(current.className).toMatch(/underline/)

    // O link usa um tom mais claro/neutro em repouso e escurece pra um
    // verde de destaque da paleta (não cinza) no hover — comunica "isso é
    // clicável", sem nunca ficar idêntico à página em que já se está.
    expect(link.className).toMatch(/text-slate-soft/)
    expect(link.className).toMatch(/hover:text-chalkboard-dark/)
    expect(link.className).toMatch(/hover:underline/)
  })

  it('links each middle item to its own level, never to the first item', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: 'Jardim I', to: '/my-classrooms/c-1' },
            { label: 'Frequência' },
          ]}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Minhas turmas' })).toHaveAttribute(
      'href',
      '/my-classrooms',
    )
    expect(screen.getByRole('link', { name: 'Jardim I' })).toHaveAttribute(
      'href',
      '/my-classrooms/c-1',
    )
    expect(screen.getByText('Frequência')).toHaveAttribute('aria-current', 'page')
  })

  // Bug relatado: a setinha vivia dentro do link do primeiro item, então
  // numa trilha de 3+ níveis ela pulava pro topo em vez de voltar pro
  // nível anterior de verdade.
  it('sends the back arrow to the immediately previous level, not to the top of the trail', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: 'Jardim I', to: '/my-classrooms/c-1' },
            { label: 'Frequência' },
          ]}
        />
      </MemoryRouter>,
    )

    const backLink = screen.getByRole('link', { name: 'Voltar' })
    expect(backLink).toHaveAttribute('href', '/my-classrooms/c-1')
    expect(backLink).not.toHaveAttribute('href', '/my-classrooms')
  })

  // Com só 2 níveis, o nível anterior já É o primeiro item — a seta e o
  // link de texto apontam pro mesmo lugar, mas continuam sendo dois
  // controles distintos (não mais o mesmo <a> fazendo as duas coisas).
  it('points the back arrow to the first item when there are only 2 levels', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[{ label: 'Alunos', to: '/students' }, { label: 'Sofia Andrade' }]}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/students')
    expect(screen.getByRole('link', { name: 'Alunos' })).toHaveAttribute('href', '/students')
  })
})
