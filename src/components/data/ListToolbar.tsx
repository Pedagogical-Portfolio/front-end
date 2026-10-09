import type { ReactNode } from 'react'
import { HiOutlineMagnifyingGlass } from 'react-icons/hi2'
import { Input, Select, type SelectOption } from '@/components/ui'

export interface ListToolbarProps {
  title: string
  subtitle?: string

  // Busca (opcional). Quando ausente, a barra não mostra o campo.
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string

  // Filtro de status (opcional).
  statusValue?: string
  onStatusChange?: (value: string) => void
  statusOptions?: SelectOption[]

  // Filtro extra opcional (ex.: perfil de acesso em Usuários) — renderizado
  // entre o filtro de status e a ação; a página monta o próprio <Select>.
  extraFilter?: ReactNode

  // Ação principal (ex.: botão "Novo…").
  action?: ReactNode
}

const DEFAULT_STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todos os status' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
]

// Cabeçalho reutilizável das telas de listagem: título/subtítulo à esquerda;
// busca + filtro de status + ação à direita (empilha no mobile). Controles
// enxutos com feedback de hover, para affordance clara (público inclui
// pessoas mais velhas).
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
      {/* No mobile o nome da seção já vem no MobileHeader — repetir aqui só
          gastaria altura de tela. */}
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
