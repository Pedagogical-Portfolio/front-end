import { HiOutlineArrowsUpDown, HiOutlineChevronDown, HiOutlineChevronUp } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

// Cabeçalho de coluna ordenável — solto igual a qualquer outro cabeçalho da
// tabela quando inativo (mesmo texto/uppercase do `<th>`, sem contorno nem
// fundo, só o cursor indica clique), mas com um ícone de seta dupla apagado
// ao lado do rótulo pra diferenciar de uma coluna que não é ordenável —
// sem ele, as duas ficam visualmente idênticas e não dá pra saber onde
// clicar sem tentar em cada uma. Vira verde (`chalkboard`, a cor primária)
// com uma seta de direção só quando é a ordenação ativa — pra cima em
// ordem crescente, pra baixo em decrescente. Compartilhado por toda tabela
// do sistema (via DataTable) e por ClassroomStudentsPage.
export function SortableHeader({
  label,
  active,
  direction,
  onClick,
}: {
  label: string
  active: boolean
  direction: 'asc' | 'desc'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Ordenar por ${label}`}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 uppercase transition-colors',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-chalkboard',
        active ? 'font-medium text-chalkboard' : 'text-slate-soft hover:text-chalkboard',
      )}
    >
      {label}
      {active ? (
        direction === 'asc' ? (
          <HiOutlineChevronUp className="h-3.5 w-3.5" />
        ) : (
          <HiOutlineChevronDown className="h-3.5 w-3.5" />
        )
      ) : (
        <HiOutlineArrowsUpDown className="h-3.5 w-3.5 text-slate-muted" />
      )}
    </button>
  )
}
