import { useUrlState } from './useUrlState'
import type { SelectOption } from '@/components/ui'

export const ALL_STATUSES = 'all'

export interface StatusFilterLabels {
  active: string
  inactive: string
  all: string
}

export const MASCULINE_STATUS_LABELS: StatusFilterLabels = {
  active: 'Ativos',
  inactive: 'Inativos',
  all: 'Todos',
}

export const FEMININE_STATUS_LABELS: StatusFilterLabels = {
  active: 'Ativas',
  inactive: 'Inativas',
  all: 'Todas',
}

export function statusFilterOptions(
  labels: StatusFilterLabels = MASCULINE_STATUS_LABELS,
): SelectOption[] {
  return [
    { value: 'active', label: labels.active },
    { value: 'inactive', label: labels.inactive },
    { value: ALL_STATUSES, label: labels.all },
  ]
}

// Toda lista abre só com os ativos (decisão do usuário): o inativado some da visão padrão e volta
// pelo filtro. `apiStatus` é o que vai para a API; "todos" não filtra.
export function useStatusFilter(defaultStatus = 'active') {
  const [status, setStatus] = useUrlState('status', defaultStatus)
  return {
    status,
    setStatus,
    apiStatus: status === ALL_STATUSES ? undefined : status,
    isDefault: status === defaultStatus,
  }
}
