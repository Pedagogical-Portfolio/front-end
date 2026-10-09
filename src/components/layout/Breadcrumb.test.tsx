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
    expect(current.className).toMatch(/underline/)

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
