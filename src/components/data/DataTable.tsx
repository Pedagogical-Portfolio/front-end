import type { ReactNode } from 'react'
import { HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { Card, Select, Skeleton } from '@/components/ui'
import { SortableHeader } from './SortableHeader'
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

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50]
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
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
  itemNoun = 'registro(s)',
  isFiltered = false,
  sort = null,
  onSortChange,
}: DataTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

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
                    'px-5 py-4 text-xs font-medium tracking-wide text-slate-soft uppercase',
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

      {total > 0 && (
        <div className="flex flex-col gap-4 border-t border-chalk-dust px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-mid">
            {total} {itemNoun}
            {isFiltered ? ' filtrado(s)' : ''}
          </p>

          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <div className="flex items-center gap-2 text-sm text-slate-mid">
              Mostrar
              <Select
                bare
                size="sm"
                aria-label="Linhas por página"
                className="w-auto font-medium"
                options={pageSizeOptions.map((option) => ({
                  value: String(option),
                  label: String(option),
                }))}
                value={String(pageSize)}
                onChange={(event) => onPageSizeChange(Number(event.target.value))}
              />
              linhas
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Página anterior"
                disabled={page <= 1}
                onClick={() => onPageChange(Math.max(1, page - 1))}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-soft border-chalk-dust text-slate-mid transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard disabled:cursor-not-allowed disabled:opacity-40"
              >
                <HiOutlineChevronLeft className="h-4 w-4" />
              </button>
              <span className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-chalkboard px-3 text-sm font-medium text-white">
                {page}
              </span>
              <span className="px-1 text-sm text-slate-muted">de {totalPages}</span>
              <button
                type="button"
                aria-label="Próxima página"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-soft border-chalk-dust text-slate-mid transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard disabled:cursor-not-allowed disabled:opacity-40"
              >
                <HiOutlineChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
