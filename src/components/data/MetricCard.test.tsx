import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MetricCard } from './MetricCard'

describe('MetricCard', () => {
  it('shows a skeleton while loading, not the children', () => {
    render(
      <MetricCard title="Registros por turma" isLoading isError={false}>
        <p>conteúdo do gráfico</p>
      </MetricCard>,
    )
    expect(screen.queryByText('conteúdo do gráfico')).not.toBeInTheDocument()
  })

  it('shows an error state independent of other cards', () => {
    render(
      <MetricCard title="Registros por turma" isLoading={false} isError errorMessage="Falhou">
        <p>conteúdo do gráfico</p>
      </MetricCard>,
    )
    expect(screen.getByText('Não foi possível carregar')).toBeInTheDocument()
    expect(screen.getByText('Falhou')).toBeInTheDocument()
    expect(screen.queryByText('conteúdo do gráfico')).not.toBeInTheDocument()
  })

  it('shows an empty state message when there is no data for the filter', () => {
    render(
      <MetricCard
        title="Registros por turma"
        isLoading={false}
        isError={false}
        isEmpty
        emptyMessage="Nada por aqui"
      >
        <p>conteúdo do gráfico</p>
      </MetricCard>,
    )
    expect(screen.getByText('Nada por aqui')).toBeInTheDocument()
  })

  it('renders the children once loaded, without error and with data', () => {
    render(
      <MetricCard title="Registros por turma" isLoading={false} isError={false}>
        <p>conteúdo do gráfico</p>
      </MetricCard>,
    )
    expect(screen.getByText('conteúdo do gráfico')).toBeInTheDocument()
  })
})
