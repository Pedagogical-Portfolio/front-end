import type { ReactNode } from 'react'
import { HiOutlineMagnifyingGlass } from 'react-icons/hi2'
import { Input, Select, type SelectOption } from '@/components/ui'
import { PageHeader } from '@/components/layout/PageHeader'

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

  // Um ou mais botões (fragmento); o espaçamento entre eles é da própria barra.
  action?: ReactNode

  // Lista que é uma seção dentro de outra página (título h2, visível também no celular).
  isSection?: boolean
}

const DEFAULT_STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todos os status' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
]

// Título e botões numa linha, filtros na de baixo: novos botões ou filtros nunca disputam o mesmo espaço.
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
  isSection = false,
}: ListToolbarProps) {
  const hasFilters = Boolean(onSearchChange || onStatusChange || extraFilter)

  return (
    <div className="mb-6 flex flex-col gap-4">
      <PageHeader
        className="mb-0"
        title={title}
        subtitle={subtitle}
        actions={action}
        isMenuPage={!isSection}
        isSection={isSection}
      />

      {hasFilters && (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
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
        </div>
      )}
    </div>
  )
}
