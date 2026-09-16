import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable, type DataTableColumn } from './DataTable'

interface Row {
  id: string
  name: string
}

const columns: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Nome', render: (row) => row.name },
]

function baseProps() {
  return {
    columns,
    items: [] as Row[],
    getRowKey: (row: Row) => row.id,
    page: 1,
    pageSize: 10,
    total: 0,
    onPageChange: vi.fn(),
    onPageSizeChange: vi.fn(),
  }
}

describe('DataTable', () => {
  it('renders rows via column render', () => {
    render(
      <DataTable
        {...baseProps()}
        items={[
          { id: '1', name: 'Turma A' },
          { id: '2', name: 'Turma B' },
        ]}
        total={2}
      />,
    )
    expect(screen.getByText('Turma A')).toBeInTheDocument()
    expect(screen.getByText('Turma B')).toBeInTheDocument()
    expect(screen.getByText(/2 registro\(s\)/)).toBeInTheDocument()
  })

  it('renders the empty state when there are no items', () => {
    render(<DataTable {...baseProps()} emptyState={<span>Vazio</span>} />)
    expect(screen.getByText('Vazio')).toBeInTheDocument()
  })

  it('changes page size through the selector', async () => {
    const props = baseProps()
    render(<DataTable {...props} items={[{ id: '1', name: 'X' }]} total={100} />)
    await userEvent.selectOptions(screen.getByLabelText('Linhas por página'), '50')
    expect(props.onPageSizeChange).toHaveBeenCalledWith(50)
  })

  it('disables previous on the first page and advances with next', async () => {
    const props = baseProps()
    render(<DataTable {...props} items={[{ id: '1', name: 'X' }]} total={100} pageSize={10} />)
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(props.onPageChange).toHaveBeenCalledWith(2)
  })
})
