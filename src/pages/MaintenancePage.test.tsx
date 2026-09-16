import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MaintenancePage } from './MaintenancePage'

describe('MaintenancePage', () => {
  it('shows the generic message when none is given', () => {
    render(<MaintenancePage />)
    expect(screen.getByText('Sistema em manutenção')).toBeInTheDocument()
    expect(
      screen.getByText('Estamos fazendo uma manutenção rápida. Voltamos em breve.'),
    ).toBeInTheDocument()
  })

  it('shows the custom return-time message instead, when the API sent one', () => {
    render(<MaintenancePage message="Voltamos às 15h." />)
    expect(screen.getByText('Voltamos às 15h.')).toBeInTheDocument()
    expect(
      screen.queryByText('Estamos fazendo uma manutenção rápida. Voltamos em breve.'),
    ).not.toBeInTheDocument()
  })
})
