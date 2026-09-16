import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ListPagination } from './ListPagination'

describe('ListPagination', () => {
  it('shows the current page and total', () => {
    render(<ListPagination page={2} totalPages={5} onPageChange={vi.fn()} />)

    expect(screen.getByText('Página 2 de 5')).toBeInTheDocument()
  })

  it('disables "Anterior" on the first page and "Próxima" on the last', () => {
    const { rerender } = render(
      <ListPagination page={1} totalPages={3} onPageChange={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Próxima' })).not.toBeDisabled()

    rerender(<ListPagination page={3} totalPages={3} onPageChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Anterior' })).not.toBeDisabled()
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled()
  })

  it('calls onPageChange with the previous/next page', async () => {
    const onPageChange = vi.fn()
    render(<ListPagination page={2} totalPages={5} onPageChange={onPageChange} />)

    await userEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(onPageChange).toHaveBeenCalledWith(1)

    await userEvent.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(onPageChange).toHaveBeenCalledWith(3)
  })
})
