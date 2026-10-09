import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

export interface TableSortState {
  key: string
  direction: 'asc' | 'desc'
}

// sortBy e sortOrder num único setSearchParams: duas chamadas no mesmo clique competem e a segunda apaga a primeira.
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
