import { HiOutlineArrowsUpDown, HiOutlineChevronDown, HiOutlineChevronUp } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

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
