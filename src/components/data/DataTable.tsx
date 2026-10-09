import type { ReactNode } from 'react'
import { Card, Skeleton } from '@/components/ui'
import { SortableHeader } from './SortableHeader'
import { TablePagination } from './TablePagination'
import type { TableSortState } from '@/hooks/useTableSort'
import { cn } from '@/utils/cn'

export interface DataTableColumn<T> {
  key: string
  header: string
  render: (item: T) => ReactNode
  // Classe aplicada à célula e ao cabeçalho (largura, alinhamento).
  className?: string
  // Chave de ordenação aceita pelo backend para esta coluna — só presente
  // em colunas que mapeiam direto pra um campo real da entidade (nunca um
  // valor resolvido por lookup/join no frontend).
  sortKey?: string
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  items: T[]
  getRowKey: (item: T) => string
  isLoading?: boolean
  emptyState?: ReactNode

  page: number
  pageSize: number
  total: number
  pageSizeOptions?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  // Rótulo do total no rodapé ("registro(s)", "turma(s)", etc.).
  itemNoun?: string
  isFiltered?: boolean

  sort?: TableSortState | null
  onSortChange?: (key: string) => void
}

const SKELETON_ROWS = 5

export function DataTable<T>({
  columns,
  items,
  getRowKey,
  isLoading = false,
  emptyState,
  page,
  pageSize,
  total,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
  itemNoun = 'registro(s)',
  isFiltered = false,
  sort = null,
  onSortChange,
}: DataTableProps<T>) {
  return (
    <Card padding="none">
      <div className="overflow-x-auto">
        <table className="data-table w-full border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-chalk-dust">
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={cn(
                    // Maior e mais contrastado que o corpo continua sendo
                    // (slate-mid, não slate-dark) — cabeçalho precisa se
                    // destacar do conteúdo, não competir com ele (seção 6
                    // do pedido: tabelas maiores pediam cabeçalho à altura).
                    'px-5 py-4 text-sm font-medium tracking-wide text-slate-mid uppercase',
                    column.className,
                  )}
                >
                  {column.sortKey ? (
                    <SortableHeader
                      label={column.header}
                      active={sort?.key === column.sortKey}
                      direction={sort?.direction ?? 'asc'}
                      onClick={() => onSortChange?.(column.sortKey as string)}
                    />
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: SKELETON_ROWS }).map((_, rowIndex) => (
                <tr key={rowIndex} className="border-b border-chalk-dust last:border-0">
                  {columns.map((column) => (
                    <td key={column.key} data-label={column.header} className="px-5 py-4">
                      <Skeleton className="h-4 w-28" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={columns.length} data-label="" className="px-5 py-12">
                  {emptyState}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={getRowKey(item)}
                  className="border-b border-chalk-dust transition-colors last:border-0 hover:bg-chalkboard-bg"
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      data-label={column.header}
                      className={cn('px-5 py-4 text-base text-slate-dark', column.className)}
                    >
                      {column.render(item)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        page={page}
        pageSize={pageSize}
        total={total}
        pageSizeOptions={pageSizeOptions}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        itemNoun={itemNoun}
        isFiltered={isFiltered}
      />
    </Card>
  )
}
