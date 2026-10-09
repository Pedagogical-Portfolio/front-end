import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TablePagination } from './TablePagination'

describe('TablePagination', () => {
  it('renders nothing when there are no items', () => {
    const { container } = render(
      <TablePagination page={1} pageSize={20} total={0} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the total and page indicator, disabling edges appropriately', () => {
    render(
      <TablePagination page={1} pageSize={20} total={5} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />,
    )

    expect(screen.getByText('5 registro(s)')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('de 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled()
  })

  it('calls onPageChange when navigating to the next page', async () => {
    const onPageChange = vi.fn()
    render(
      <TablePagination
        page={1}
        pageSize={2}
        total={5}
        onPageChange={onPageChange}
        onPageSizeChange={vi.fn()}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })
})
