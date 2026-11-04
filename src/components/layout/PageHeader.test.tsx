import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PageHeader } from './PageHeader'

describe('PageHeader', () => {
  it('renders the page title as the h1, with subtitle and actions', () => {
    render(
      <PageHeader title="Equipe" subtitle="Contas da escola." actions={<button>Nova conta</button>} />,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Equipe' })).toBeInTheDocument()
    expect(screen.getByText('Contas da escola.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nova conta' })).toBeInTheDocument()
  })

  it('keeps a menu page title for screen readers while the phone header already shows it', () => {
    render(<PageHeader isMenuPage title="Calendário" subtitle="Eventos da escola." />)

    const heading = screen.getByRole('heading', { level: 1, name: 'Calendário' })
    expect(heading).toHaveClass('sr-only', 'lg:not-sr-only')
    expect(screen.getByText('Eventos da escola.')).not.toHaveClass('sr-only')
  })

  it('shows the leading element beside the title', () => {
    render(<PageHeader title="Ana Souza" leading={<span>Foto</span>} />)

    expect(screen.getByText('Foto')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Ana Souza' })).toBeInTheDocument()
  })

  it('renders a section title as h2 inside another page', () => {
    render(<PageHeader isSection title="Turmas do professor" />)

    expect(screen.getByRole('heading', { level: 2, name: 'Turmas do professor' })).toBeInTheDocument()
  })
})
