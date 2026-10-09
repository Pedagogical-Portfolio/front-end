import { HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { Select } from '@/components/ui'

export interface TablePaginationProps {
  page: number
  pageSize: number
  total: number
  pageSizeOptions?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  // Rótulo do total no rodapé ("registro(s)", "turma(s)", etc.).
  itemNoun?: string
  isFiltered?: boolean
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50]

// Rodapé de paginação padrão — extraído de DataTable pra ser reaproveitado
// também pelas tabelas com layout próprio (Frequência, Conteúdo diário,
// Avaliação BNCC), que não usam DataTable por terem colunas dinâmicas
// (dias do mês, etapas) que não cabem no formato genérico de coluna dele.
// Mesmo componente, mesma posição — nunca uma paginação reimplementada por
// tela (seção 5 do pedido).
export function TablePagination({
  page,
  pageSize,
  total,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
  itemNoun = 'registro(s)',
  isFiltered = false,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (total === 0) return null

  return (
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
  )
}
