import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Breadcrumb } from './Breadcrumb'

describe('Breadcrumb', () => {
  it('shows the current item darker/bold and without underline, distinct from the clickable link', () => {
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
    expect(current.className).not.toMatch(/underline/)

    // O link usa um tom mais claro/neutro em repouso (só escurece no hover)
    // e só ganha sublinhado ao passar o mouse — comunica "isso é clicável e
    // leva de volta", sem nunca ficar idêntico à página em que já se está.
    expect(link.className).toMatch(/text-slate-soft/)
    expect(link.className).toMatch(/hover:text-slate-dark/)
    expect(link.className).toMatch(/hover:underline/)
  })
})
