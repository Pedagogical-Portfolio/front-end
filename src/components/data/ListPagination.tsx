import { HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi2'
import { Button } from '@/components/ui'
import { cn } from '@/utils/cn'

export interface ListPaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  className?: string
}

// Rodapé "Página X de Y" + Anterior/Próxima, para listas em card (não em
// tabela — o `DataTable` já tem seu próprio rodapé, com seletor de linhas
// por página). Quem chama decide quando mostrar (normalmente só quando há
// mais de uma página).
export function ListPagination({ page, totalPages, onPageChange, className }: ListPaginationProps) {
  return (
    <div className={cn('mt-6 flex items-center justify-between', className)}>
      <span className="text-xs text-slate-muted">
        Página {page} de {totalPages}
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<HiOutlineChevronLeft className="h-4 w-4" />}
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          rightIcon={<HiOutlineChevronRight className="h-4 w-4" />}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Próxima
        </Button>
      </div>
    </div>
  )
}
