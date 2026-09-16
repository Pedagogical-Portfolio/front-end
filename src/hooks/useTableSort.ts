import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

export interface TableSortState {
  key: string
  direction: 'asc' | 'desc'
}

// Ordenação de tabela persistida na URL (mesmo motivo de useUrlState:
// sobrevive a voltar/recarregar a página) — clicar na mesma coluna inverte a
// direção, clicar numa coluna nova sempre começa em 'asc'.
//
// `sortBy` e `sortOrder` são escritos numa ÚNICA chamada de
// `setSearchParams`, não duas (uma por parâmetro via useUrlState) — o
// `setSearchParams` do react-router monta o próximo valor a partir do
// `location.search` já capturado na renderização atual; duas chamadas
// sequenciais no mesmo clique competem pela mesma base desatualizada, e a
// segunda (com `replace: true`) apaga o que a primeira acabou de gravar.
// Foi exatamente esse race que deixava a ordenação "sem efeito" ao clicar
// numa coluna nova (só reordenar a mesma coluna, um único `setSearchParams`,
// funcionava).
export function useTableSort(defaultKey: string) {
  const [searchParams, setSearchParams] = useSearchParams()
  const key = searchParams.get('sortBy') ?? defaultKey
  const direction: 'asc' | 'desc' = searchParams.get('sortOrder') === 'desc' ? 'desc' : 'asc'

  const toggleSort = useCallback(
    (nextKey: string) => {
      const nextDirection: 'asc' | 'desc' =
        nextKey === key && direction === 'asc' ? 'desc' : 'asc'

      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current)
          if (nextKey === defaultKey) params.delete('sortBy')
          else params.set('sortBy', nextKey)

          if (nextDirection === 'asc') params.delete('sortOrder')
          else params.set('sortOrder', nextDirection)

          return params
        },
        { replace: true },
      )
    },
    [key, direction, defaultKey, setSearchParams],
  )

  return { sort: { key, direction }, toggleSort }
}
