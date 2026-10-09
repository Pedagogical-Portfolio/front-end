import type { ReactNode } from 'react'
import { HiOutlineMagnifyingGlass } from 'react-icons/hi2'
import { Input, Select, type SelectOption } from '@/components/ui'

export interface ListToolbarProps {
  title: string
  subtitle?: string

  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string

  statusValue?: string
  onStatusChange?: (value: string) => void
  statusOptions?: SelectOption[]

  extraFilter?: ReactNode

  action?: ReactNode
}

const DEFAULT_STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todos os status' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
]

export function ListToolbar({
  title,
  subtitle,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Buscar…',
  statusValue,
  onStatusChange,
  statusOptions = DEFAULT_STATUS_OPTIONS,
  extraFilter,
  action,
}: ListToolbarProps) {
  return (
    <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      {/* No mobile o título já está no MobileHeader. */}
      <div className="hidden lg:block">
        <h1 className="text-title font-medium text-slate-dark">{title}</h1>
        {subtitle && <p className="text-sm text-slate-mid">{subtitle}</p>}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {onSearchChange && (
          <div className="sm:w-64">
            <Input
              bare
              type="search"
              aria-label="Buscar"
              placeholder={searchPlaceholder}
              leftIcon={<HiOutlineMagnifyingGlass className="h-4 w-4" />}
              value={searchValue ?? ''}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </div>
        )}
        {onStatusChange && (
          <div className="sm:w-48">
            <Select
              bare
              aria-label="Filtrar por status"
              options={statusOptions}
              value={statusValue}
              onChange={(event) => onStatusChange(event.target.value)}
            />
          </div>
        )}
        {extraFilter}
        {action}
      </div>
    </header>
  )
}
